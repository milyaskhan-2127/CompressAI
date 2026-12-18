"""Prepare fixed, reproducible data and measure examples using the production tools."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from skimage import data

from .contracts import Objective, Strategy
from .imaging import complexity, encode, inspect, measure


def graphic(kind: str, variation: int) -> Image.Image:
    width, height = 960, 640
    if kind == "logo":
        frame = Image.new("RGBA", (width, height))
        draw = ImageDraw.Draw(frame)
        for index, color in enumerate(((50, 109, 163, 250), (65, 131, 120, 192), (140, 126, 175, 150))):
            shift = index * 45 + variation * 12
            draw.rounded_rectangle((140 + shift, 110 + shift, 790 - shift, 500 - shift),
                                   radius=80 - index * 14, outline=color, width=36)
        draw.ellipse((412, 254, 538, 380), fill=(32, 59, 85, 230))
        return frame
    if kind == "screenshot":
        frame = Image.new("RGB", (width, height), "#d6e1eb")
        draw = ImageDraw.Draw(frame)
        draw.rounded_rectangle((50, 50, 910, 586), radius=32, fill="#203b55")
        draw.rounded_rectangle((240, 70, 890, 565), radius=25, fill="#c5d3e0")
        draw.text((270, 100), "WORKSPACE ACTIVITY", fill="#203b55", font_size=27)
        for index in range(8):
            y = 150 + index * 48
            draw.rounded_rectangle((270, y, 850, y + 36), radius=10, fill="#d6e1eb")
            draw.text((289, y + 7), f"Record {index + variation:03}   •   Completed inspection",
                      fill="#203b55", font_size=17)
        return frame
    rng = np.random.default_rng(100 + variation)
    y, x = np.mgrid[0:height, 0:width]
    bands = np.stack([150 + 34 * np.sin(x / 105), 180 + 29 * np.cos(y / 95), 201 + 21 * np.sin((x + y) / 125)], axis=-1)
    frame = Image.fromarray(np.clip(bands + rng.normal(0, 3, bands.shape), 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(frame)
    for index in range(18):
        left = int(rng.integers(55, 820))
        top = int(rng.integers(60, 480))
        size = int(rng.integers(38, 100))
        draw.arc((left, top, left + size, top + size), 10, 298,
                 fill=("#326da3", "#38556f", "#d6e1eb")[index % 3], width=3)
    return frame


def prepare_data(workspace: Path) -> tuple[list[dict], list[dict]]:
    destination = workspace / "datasets"
    destination.mkdir(parents=True, exist_ok=True)
    definitions = [
        ("photo", "High-resolution photograph", lambda: Image.fromarray(data.astronaut()).resize((1024, 1024), Image.Resampling.LANCZOS),
         "scikit-image astronaut; NASA public-domain photograph, resampled to 1024 × 1024", "evaluation", .45, .90),
        ("screenshot", "Screenshot containing text", lambda: graphic("screenshot", 0),
         "Original reproducible workspace mock screenshot", "evaluation", None, .98),
        ("logo", "Transparent logo", lambda: graphic("logo", 0),
         "Original reproducible alpha artwork", "evaluation", None, .99),
        ("landscape", "Detailed landscape", lambda: Image.fromarray(data.rocket()),
         "scikit-image rocket; public-domain Cape Canaveral photograph, see scikit-image data attribution", "evaluation", .40, .92),
        ("illustration", "Digital illustration", lambda: graphic("illustration", 0),
         "Original reproducible illustration, random seed 100", "evaluation", None, .95),
        ("coffee-example", "Coffee photograph", lambda: Image.fromarray(data.coffee()),
         "scikit-image coffee; credited in upstream data documentation", "example", .60, .90),
        ("screen-example", "Workspace screenshot", lambda: graphic("screenshot", 6),
         "Original example screenshot with separate records", "example", None, .96),
        ("logo-example", "Transparent sample graphic", lambda: graphic("logo", 3),
         "Original alpha graphic with separate geometry", "example", None, .98),
        ("illustration-example", "Illustration example", lambda: graphic("illustration", 7),
         "Original reproducible illustration, random seed 107", "example", None, .94),
        ("memory-source", "Memory source graphic", lambda: graphic("screenshot", 40),
         "Original memory-only screenshot", "memory", None, .98),
        ("memory-target", "Memory transfer graphic", lambda: graphic("screenshot", 90),
         "Original comparison screenshot distinct from memory source", "memory", None, .98),
        ("demo-photo", "Demonstration photograph", lambda: Image.fromarray(data.chelsea()),
         "scikit-image Chelsea; credited in upstream data documentation", "demo", .19, .94),
        ("demo-infeasible", "Infeasible demonstration", lambda: graphic("logo", 5),
         "Original alpha artwork with one-byte target", "demo", 0, .99),
    ]
    cases, examples = [], []
    for identifier, label, build, provenance, split, ratio, ssim in definitions:
        path = destination / f"{identifier}.png"
        if not path.is_file():
            build().save(path, compress_level=0)
        facts = {**inspect(path, path.name, 25_000_000), **complexity(path)}
        objective = Objective(
            goal="min_size" if ratio is None else "max_quality",
            target_bytes=None if ratio is None else max(1, int(facts["bytes"] * ratio)),
            minimum_ssim=ssim, episodic_memory=split in {"memory", "demo"},
        )
        if split == "example":
            strategy = Strategy(format="WEBP", lossless=facts["category"] != "photo or detailed illustration", quality=85)
            candidate = destination / f"{identifier}.webp"
            encode(path, candidate, strategy)
            examples.append({
                "id": identifier, "provenance": provenance, "image": facts,
                "objective": objective.model_dump(mode="json"), "strategy": strategy.model_dump(),
                "measured": measure(path, candidate, objective, facts),
            })
        else:
            cases.append({
                "id": identifier, "label": label, "split": split, "provenance": provenance,
                "profile": facts, "objective": objective.model_dump(mode="json"), "path": path,
            })
    return cases, examples
