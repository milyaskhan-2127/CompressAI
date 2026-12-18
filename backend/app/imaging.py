import hashlib
import io
import math
import warnings
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageCms, ImageOps
from skimage.metrics import peak_signal_noise_ratio, structural_similarity

from .contracts import Objective, Strategy

EXTENSIONS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
SUFFIX = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}
LANCZOS = Image.Resampling.LANCZOS
MIN_SIDE = 3
MAX_SIDE = 16000
BACKGROUND_COLORS = ((32, 59, 85), (214, 225, 235))


class ImageValidationError(ValueError):
    pass


def open_normalized(path: Path) -> Image.Image:
    with Image.open(path, formats=list(SUFFIX)) as decoded:
        decoded.load()
        frame = ImageOps.exif_transpose(decoded)
        alpha = frame.convert("RGBA").getchannel("A") if "A" in frame.getbands() or "transparency" in frame.info else None
        icc = frame.info.get("icc_profile")
        try:
            if icc:
                color = frame if frame.mode in {"RGB", "CMYK", "L", "LAB"} else frame.convert("RGB")
                rgb = ImageCms.profileToProfile(
                    color, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"), outputMode="RGB"
                )
            else:
                rgb = frame.convert("RGB")
        except (OSError, ValueError, ImageCms.PyCMSError) as exc:
            raise ImageValidationError("The embedded color profile could not be converted to sRGB.") from exc
        if alpha is not None and alpha.getextrema()[0] < 255:
            rgb.putalpha(alpha)
        return rgb


def inspect(path: Path, original_name: str, max_pixels: int) -> dict:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(path, formats=list(SUFFIX)) as source:
                image_format = source.format
                if EXTENSIONS.get(Path(original_name).suffix.lower()) != image_format:
                    raise ImageValidationError("The file extension does not match a supported decoded format.")
                if getattr(source, "n_frames", 1) != 1:
                    raise ImageValidationError("Animated and multi-frame images are unsupported.")
                width, height = source.size
                input_mode = source.mode
                if min(width, height) < MIN_SIDE or max(width, height) > MAX_SIDE or width * height > max_pixels:
                    raise ImageValidationError("Image dimensions are outside the allowed decoded limits.")
                source.verify()
            image = open_normalized(path)
    except ImageValidationError:
        raise
    except (ValueError, OSError, SyntaxError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ImageValidationError("The image is corrupt or could not be decoded safely.") from exc
    with path.open("rb") as raw:
        digest = hashlib.file_digest(raw, "sha256").hexdigest()
    return {
        "name": Path(original_name).name, "format": image_format, "bytes": path.stat().st_size,
        "width": image.width, "height": image.height, "color_mode": input_mode,
        "transparent": image.mode == "RGBA", "sha256": digest,
    }


def complexity(path: Path) -> dict:
    original = open_normalized(path)
    original.thumbnail((384, 384), LANCZOS)
    gray = np.asarray(original.convert("L"))
    histogram = np.bincount(gray.ravel(), minlength=256) / gray.size
    nonzero = histogram[histogram > 0]
    entropy = float(-(nonzero * np.log2(nonzero)).sum())
    edges = float(np.count_nonzero(cv2.Canny(gray, 65, 150)) / gray.size)
    if original.mode == "RGBA":
        category = "transparent graphic"
    elif entropy < 5.0:
        category = "graphic or screenshot"
    else:
        category = "photo or detailed illustration"
    return {"category": category, "entropy": round(entropy, 4), "edge_density": round(edges, 4)}


def allowed(strategy: Strategy, objective: Objective, profile: dict) -> str | None:
    if objective.output_format != "AUTO" and strategy.format != objective.output_format:
        return "Requested output format would change."
    if objective.preserve_resolution and strategy.scale_percent != 100:
        return "Resolution must be preserved."
    if profile["transparent"] and objective.preserve_transparency and strategy.format == "JPEG":
        return "JPEG cannot preserve alpha transparency."
    return None


def encode(original: Path, destination: Path, strategy: Strategy) -> dict:
    frame = open_normalized(original)
    if strategy.scale_percent != 100:
        scale = strategy.scale_percent / 100
        frame = frame.resize((max(MIN_SIDE, round(frame.width * scale)), max(MIN_SIDE, round(frame.height * scale))), LANCZOS)
    if strategy.format == "JPEG":
        if frame.mode == "RGBA":
            frame = Image.alpha_composite(Image.new("RGBA", frame.size, (*BACKGROUND_COLORS[1], 255)), frame)
        frame = frame.convert("RGB")
        options = {"quality": strategy.quality, "optimize": True, "progressive": strategy.progressive}
    elif strategy.format == "WEBP":
        options = {"quality": strategy.quality, "lossless": strategy.lossless, "method": strategy.effort, "alpha_quality": 100}
    else:
        options = {"compress_level": round(strategy.effort * 9 / 6)}
    destination.parent.mkdir(parents=True, exist_ok=True)
    partial = destination.with_suffix(destination.suffix + ".tmp")
    try:
        frame.save(partial, format=strategy.format, **options)
        partial.replace(destination)
    finally:
        partial.unlink(missing_ok=True)
    return {"format": strategy.format, "bytes": destination.stat().st_size, "width": frame.width, "height": frame.height}


def composite(frame: Image.Image, color: tuple[int, int, int]) -> np.ndarray:
    if frame.mode == "RGBA":
        frame = Image.alpha_composite(Image.new("RGBA", frame.size, (*color, 255)), frame)
    return np.asarray(frame.convert("RGB"))


def measure(original_path: Path, candidate_path: Path, objective: Objective, profile: dict) -> dict:
    original = open_normalized(original_path)
    with Image.open(candidate_path) as decoded:
        actual_format = decoded.format
        decoded.verify()
    candidate = open_normalized(candidate_path)
    actual_dimensions = candidate.size
    resized = actual_dimensions != original.size
    reference_alpha = original.getchannel("A").resize(actual_dimensions, LANCZOS) if original.mode == "RGBA" else None
    alpha_same = reference_alpha is None or (
        candidate.mode == "RGBA" and np.array_equal(np.asarray(reference_alpha), np.asarray(candidate.getchannel("A")))
    )
    if resized:
        candidate = candidate.resize(original.size, LANCZOS)
    # Per-channel SSIM limits transient allocation for large images.
    scores = []
    error = []
    window = min(7, min(original.size))
    window -= int(window % 2 == 0)
    for color in BACKGROUND_COLORS if original.mode == "RGBA" else BACKGROUND_COLORS[:1]:
        source_rgb, result_rgb = composite(original, color), composite(candidate, color)
        scores.append(float(np.mean([
            structural_similarity(source_rgb[:, :, i], result_rgb[:, :, i], win_size=window, data_range=255)
            for i in range(3)
        ])))
        with np.errstate(divide="ignore"):
            error.append(float(peak_signal_noise_ratio(source_rgb, result_rgb, data_range=255)))
    ssim = min(scores)
    psnr = min(error)
    size = candidate_path.stat().st_size
    checks = {
        "minimum_ssim": ssim >= objective.minimum_ssim,
        "target_size": objective.target_bytes is None or size <= objective.target_bytes,
        "smaller_than_original": size < profile["bytes"],
        "resolution": not objective.preserve_resolution or not resized,
        "transparency": not objective.preserve_transparency or alpha_same,
        "format": objective.output_format == "AUTO" or actual_format == objective.output_format,
    }
    return {
        "bytes": size, "ssim": ssim, "psnr": psnr if math.isfinite(psnr) else None,
        "psnr_infinite": not math.isfinite(psnr), "format": actual_format, "alpha_preserved": alpha_same,
        "width": actual_dimensions[0], "height": actual_dimensions[1],
        "retention": math.prod(actual_dimensions) / math.prod(original.size),
        "reduction_pct": (profile["bytes"] - size) / profile["bytes"] * 100,
        "ratio": profile["bytes"] / size, "checks": checks,
        "failed_constraints": [key for key, passed in checks.items() if not passed],
        "valid": all(checks.values()), "safe": all(checks[key] for key in ("resolution", "transparency", "format")),
    }


def rank(candidate: dict, objective: Objective, profile: dict) -> tuple:
    result = candidate["metrics"]
    size, ssim = result["bytes"], result["ssim"]
    psnr = float("inf") if result["psnr_infinite"] else result["psnr"]
    if objective.goal == "max_quality":
        preference = (-ssim, -result["retention"], -psnr, size)
    else:
        preference = (size, -ssim, -result["retention"], -psnr)
    violation = max(0.0, (size - profile["bytes"] + 1) / profile["bytes"]) + max(0.0, objective.minimum_ssim - ssim)
    if objective.target_bytes:
        violation += max(0.0, (size - objective.target_bytes) / objective.target_bytes)
    return (not result["valid"], len(result["failed_constraints"]), violation, *preference, candidate["iteration"])
