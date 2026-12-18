param([int]$Repetitions = 3, [string]$BaseUrl = 'http://127.0.0.1:8000')
$ErrorActionPreference = 'Stop'
$apiBase = "$BaseUrl/api/v1"
$cases = Invoke-RestMethod "$apiBase/evaluation/cases"
$manifest = @{
    name = 'CompressAI held-out reasoning comparison'
    case_ids = @($cases | Select-Object -ExpandProperty id)
    methods = @('input_output', 'cot', 'few_shot', 'self_consistency', 'tree_of_thought', 'react', 'react_reflection')
    repetitions = $Repetitions
} | ConvertTo-Json
$experiment = Invoke-RestMethod "$apiBase/evaluation/runs" -Method Post -ContentType 'application/json' -Body $manifest
"Evaluation ID $($experiment.id)"
"Open $BaseUrl/evaluation?run=$($experiment.id)"
