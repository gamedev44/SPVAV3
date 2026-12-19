$ErrorActionPreference = "Continue"
$root = Split-Path $PSScriptRoot -Parent
$log = Join-Path $PSScriptRoot "watch.log"
$statePath = Join-Path $PSScriptRoot "state.json"
$jobPath = Join-Path $PSScriptRoot "job.json"
$verifiedFlag = Join-Path $PSScriptRoot "VERIFIED"
$backup = Join-Path $root "backups\20261218_181119_pre_cockpit"
$hours = 8
$stallMin = 5
$end = (Get-Date).AddHours($hours)

function Write-Log([string]$msg) {
  $line = "{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg
  Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}

function Get-Count([string]$dir, [string]$filter) {
  if (-not (Test-Path -LiteralPath $dir)) { return 0 }
  return @(Get-ChildItem -LiteralPath $dir -Recurse -File -Filter $filter -ErrorAction SilentlyContinue).Count
}

function Test-Marker([string]$file, [string]$pattern) {
  if (-not (Test-Path -LiteralPath $file)) { return $false }
  return [bool](Select-String -LiteralPath $file -Pattern $pattern -SimpleMatch -Quiet)
}

Write-Log "WATCH START hours=$hours stallMin=$stallMin root=$root"
while ((Get-Date) -lt $end) {
  $cockpit = Join-Path $root "V18_Claude_Bundle\first_person\cockpit"
  $advance = Join-Path $root "game\core\Speed_Verse_Advance.html"
  $v18 = Join-Path $root "game\cockpit_subaru_v18.html"
  $layers = Join-Path $root "game\modules\cockpit_layers.js"
  $wheel = Get-Count $cockpit "wheel_*.png"
  $shift = Get-Count $cockpit "shifter_*.png"
  $plate = Test-Path (Join-Path $cockpit "plate_wide.png")
  $joyA = Test-Marker $advance "pollPad"
  $joyV = Test-Marker $v18 "readJoy"
  $git = ""
  try { $git = (git -C $root rev-parse --short HEAD 2>$null) } catch { $git = "nogit" }
  $dirty = ""
  try { $dirty = ((git -C $root status --porcelain 2>$null) | Measure-Object).Count } catch { $dirty = "?" }

  $jobNote = "idle"
  if (Test-Path -LiteralPath $jobPath) {
    try {
      $job = Get-Content -LiteralPath $jobPath -Raw | ConvertFrom-Json
      $hb = Join-Path $PSScriptRoot "heartbeat.txt"
      $stale = $true
      if (Test-Path -LiteralPath $hb) {
        $age = ((Get-Date) - (Get-Item -LiteralPath $hb).LastWriteTime).TotalMinutes
        $stale = $age -gt $stallMin
      }
      $alive = $false
      if ($job.pid) {
        $alive = [bool](Get-Process -Id ([int]$job.pid) -ErrorAction SilentlyContinue)
      }
      if ($alive -and -not $stale) {
        $jobNote = "running pid=$($job.pid) name=$($job.name)"
      } elseif ($stale -or -not $alive) {
        $jobNote = "STALL name=$($job.name) pid=$($job.pid) alive=$alive"
        Write-Log $jobNote
        if ($job.pid -and $alive) {
          Stop-Process -Id ([int]$job.pid) -Force -ErrorAction SilentlyContinue
          Write-Log "killed stalled pid=$($job.pid)"
        }
        if (Test-Path -LiteralPath $backup) {
          $map = @{
            "Speed_Verse_Advance.html" = $advance
            "cockpit_subaru_v18.html" = $v18
            "v3_glb_imposter.js" = (Join-Path $root "game\modules\v3_glb_imposter.js")
          }
          foreach ($name in $map.Keys) {
            $src = Join-Path $backup $name
            if (Test-Path -LiteralPath $src) {
              Copy-Item -LiteralPath $src -Destination $map[$name] -Force
              Write-Log "restored $name from pre-cockpit backup"
            }
          }
        }
        Remove-Item -LiteralPath $jobPath -Force -ErrorAction SilentlyContinue
        $jobNote = "restarted-from-backup"
      }
    } catch {
      $jobNote = "job-json-error"
      Write-Log "job parse failed: $($_.Exception.Message)"
    }
  }

  if (Test-Path -LiteralPath $verifiedFlag) {
    $porcelain = git -C $root status --porcelain
    if ($porcelain) {
      git -C $root add -A
      git -C $root commit -m "Verified checkpoint from watcher"
      Write-Log "committed verified checkpoint"
    }
    Remove-Item -LiteralPath $verifiedFlag -Force -ErrorAction SilentlyContinue
  }

  $snap = [ordered]@{
    time = (Get-Date -Format "o")
    head = $git
    dirty = $dirty
    plate = $plate
    wheel = $wheel
    shifter = $shift
    joyAdvance = $joyA
    joyV18 = $joyV
    layers = (Test-Path -LiteralPath $layers)
    job = $jobNote
    cockpitVerified = $false
  }
  ($snap | ConvertTo-Json -Compress) | Set-Content -LiteralPath $statePath -Encoding UTF8
  Write-Log ("tick head={0} dirty={1} plate={2} wheel={3} shifter={4} joyA={5} joyV={6} layers={7} job={8}" -f $git, $dirty, $plate, $wheel, $shift, $joyA, $joyV, $snap.layers, $jobNote)
  Start-Sleep -Seconds 60
}
Write-Log "WATCH END"
