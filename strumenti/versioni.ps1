# Fay Live - storico delle versioni e ritorno all'ultima che funziona
#
# Ogni Commit+Push con GitHub Desktop e' gia' una versione salvata. Questo strumento aggiunge
# due cose: un "segnalibro" sulle versioni provate sul PC vero (funzionante-AAAA-MM-GG) e il
# modo di tornarci senza cancellare niente (si crea una versione nuova uguale a quella vecchia).
#
# Uso (da PowerShell nella cartella C:\App\Fay-live):
#   .\strumenti\versioni.ps1                         elenco: versioni funzionanti + ultime modifiche
#   .\strumenti\versioni.ps1 -Segna -Note "..."      segna la versione di ADESSO come funzionante
#   .\strumenti\versioni.ps1 -Torna                  rimette le pagine dell'ultima versione funzionante
#   .\strumenti\versioni.ps1 -Torna -A funzionante-2026-11-29     ...oppure di una a scelta
# Dopo -Segna o -Torna: GitHub Desktop -> Push origin (porta su GitHub anche i segnalibri).
# Dopo il Push, Vercel pubblica in circa un minuto: poi si riavvia il PC centrale.
#
# Cosa NON tocca il ritorno: la cartella "programma" (i portatili hanno gia' il loro
# "Torna alla versione di prima.bat"), "strumenti" e STORICO.md.
param(
  [switch]$Segna,
  [switch]$Torna,
  [string]$A = '',
  [string]$Note = ''
)
$ErrorActionPreference = 'Stop'
$REPO = Split-Path $PSScriptRoot
Set-Location $REPO

$git = Get-ChildItem "$env:LOCALAPPDATA\GitHubDesktop" -Recurse -Filter git.exe -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match '\\cmd\\git\.exe$' } | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $git) { $git = (Get-Command git -ErrorAction SilentlyContinue).Source }
if (-not $git) { throw "Non trovo git (di solito arriva con GitHub Desktop)." }
function G { & $git @args; if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') non riuscito" } }

function Etichetta($rif) {
  $t = & $git show "${rif}:pc.html" 2>$null | Select-String -Pattern 'const VERSIONE = "([^"]+)"' | Select-Object -First 1
  if ($t) { $t.Matches[0].Groups[1].Value } else { '?' }
}
function Funzionanti { @(& $git tag --list 'funzionante-*' --sort=-creatordate) }

$sporchi = & $git status --porcelain
if (($Segna -or $Torna) -and $sporchi) {
  Write-Host "Ci sono modifiche non ancora salvate: prima fai Commit in GitHub Desktop." -ForegroundColor Yellow
  $sporchi | ForEach-Object { "   $_" }; exit 1
}

if ($Segna) {
  $nome = 'funzionante-' + (Get-Date -Format 'yyyy-MM-dd')
  $n = 2; $base = $nome
  while (& $git tag --list $nome) { $nome = "$base-$n"; $n++ }
  $et = Etichetta 'HEAD'
  $msg = if ($Note) { "$et - $Note" } else { "$et - provata sul PC vero" }
  G tag -a $nome -m $msg
  Write-Host "Segnata come funzionante: $nome  ($msg)" -ForegroundColor Green
  Write-Host "Ora in GitHub Desktop: Push origin." ; exit 0
}

if ($Torna) {
  if (-not $A) { $A = (Funzionanti | Select-Object -First 1) }
  if (-not $A) { throw "Non c'e' ancora nessuna versione segnata come funzionante." }
  & $git rev-parse --verify --quiet "$A^{commit}" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Non trovo la versione '$A'." }
  $et = Etichetta $A; $ora = Etichetta 'HEAD'
  Write-Host "Rimetto le pagine come in $A ($et). Adesso c'e' $ora." -ForegroundColor Cyan
  # tutto come nella versione scelta...
  G read-tree -u --reset $A
  # ...tranne programma, strumenti e storico, che restano quelli di adesso
  G checkout HEAD -- programma strumenti
  if (& $git ls-tree HEAD STORICO.md) { G checkout HEAD -- STORICO.md }
  if (-not (& $git status --porcelain)) { Write-Host "Le pagine sono gia' uguali a ${A}: niente da fare." ; exit 0 }
  & $git status --short
  G commit -q -m "Ritorno alla versione funzionante $A ($et)" -m "Le pagine tornano come in $A. Prima c'era $ora. Lo storico resta tutto: per riavere le modifiche tolte basta tornare alla versione di prima di questo ritorno."
  Write-Host ""
  Write-Host "Fatto (salvato come versione nuova, niente e' stato cancellato)." -ForegroundColor Green
  Write-Host "Ora: GitHub Desktop -> Push origin; dopo un minuto riavvia il PC centrale."
  Write-Host "Ricordati di scrivere il ritorno in STORICO.md."
  exit 0
}

# --- elenco ---
Write-Host "VERSIONI FUNZIONANTI (provate sul PC vero)" -ForegroundColor Green
$f = Funzionanti
if (-not $f) { "   nessuna ancora" }
foreach ($t in $f) {
  $info = & $git tag -l $t --format='%(creatordate:short)  %(contents:subject)'
  "   {0,-26} {1}" -f $t, $info
}
""
Write-Host "ULTIME MODIFICHE (la prima e' quella di adesso)" -ForegroundColor Cyan
& $git log -15 --date=format:'%d/%m %H:%M' --pretty='format:   %h  %ad  %s%d'
""
""
Write-Host "Versione in pc.html adesso: $(Etichetta 'HEAD')"
if ($sporchi) { Write-Host "Attenzione: ci sono modifiche non ancora salvate con Commit." -ForegroundColor Yellow }
