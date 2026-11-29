# Fay Live - storico delle versioni e ritorno all'ultima che funziona
#
# Ogni Commit+Push con GitHub Desktop e' gia' una versione salvata. Questo strumento aggiunge
# due cose: un "segnalibro" sulle versioni provate sul PC vero (funzionante-AAAA-MM-GG, scritto
# in strumenti\funzionanti.txt) e il
# modo di tornarci senza cancellare niente (si crea una versione nuova uguale a quella vecchia).
#
# Uso (da PowerShell nella cartella C:\App\Fay-live):
#   .\strumenti\versioni.ps1                         elenco: versioni funzionanti + ultime modifiche
#   .\strumenti\versioni.ps1 -Segna -Note "..."      segna la versione di ADESSO come funzionante
#                                                    (oppure doppio clic su "Segna come funzionante.bat")
#   .\strumenti\versioni.ps1 -Torna                  rimette le pagine dell'ultima versione funzionante
#   .\strumenti\versioni.ps1 -Torna -A funzionante-2026-11-29     ...oppure di una a scelta
# Dopo -Segna o -Torna (salvano gia' da soli il commit): GitHub Desktop -> Push origin.
# Dopo il Push, Vercel pubblica in circa un minuto: poi si riavvia il PC centrale.
#
# Cosa NON tocca il ritorno: la cartella "programma" (i portatili hanno gia' il loro
# "Torna alla versione di prima.bat"), "strumenti" e STORICO.md.
param(
  [switch]$Segna,
  [switch]$Torna,
  [string]$A = '',
  [string]$Note = '',
  [switch]$Chiedi           # da "Segna come funzionante.bat": chiede a voce cosa e' stato provato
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
# Le versioni funzionanti sono scritte in strumenti\funzionanti.txt (una per riga:
# nome | commit | data | nota). Un file e non i "tag" di git, perche' GitHub Desktop
# col Push porta su GitHub i file ma non i tag creati fuori da lui.
$ELENCO = Join-Path $PSScriptRoot 'funzionanti.txt'
function Funzionanti {
  if (-not (Test-Path $ELENCO)) { return @() }
  $righe = @(Get-Content $ELENCO -Encoding UTF8 | Where-Object { $_ -match '\|' -and $_ -notmatch '^\s*#' } | ForEach-Object {
    $p = $_ -split '\|', 4 | ForEach-Object { $_.Trim() }
    [pscustomobject]@{ Nome = $p[0]; Commit = $p[1]; Data = $p[2]; Nota = $p[3] } })
  [array]::Reverse($righe); $righe     # la piu' recente per prima
}

$sporchi = & $git status --porcelain
if (($Segna -or $Torna) -and $sporchi) {
  Write-Host "Ci sono modifiche non ancora salvate: prima fai Commit in GitHub Desktop." -ForegroundColor Yellow
  $sporchi | ForEach-Object { "   $_" }; exit 1
}

if ($Segna) {
  # si segna solo una versione gia' pubblicata: quella che i PC prendono davvero dal sito
  & $git fetch -q origin 2>$null
  $avanti = 0; try { $avanti = [int](& $git rev-list --count origin/main..HEAD 2>$null) } catch { }
  if ($avanti -gt 0) {
    Write-Host "Ci sono $avanti modifiche salvate qui ma non ancora pubblicate." -ForegroundColor Yellow
    Write-Host "Prima fai Push origin in GitHub Desktop, riapri Fay Live, provala, poi segnala."
    exit 1
  }
  if ($Chiedi) {
    Write-Host ""
    Write-Host "Versione di adesso: $(Etichetta 'HEAD')" -ForegroundColor Cyan
    Write-Host "(deve essere quella scritta in basso a sinistra in Fay Live, dopo 'Versione:')"
    $Note = Read-Host "Cosa hai provato? (es. monitor sulla TV, stampa, chiusura)"
    $ok = Read-Host "La segno come FUNZIONANTE? S/N"
    if ($ok -notmatch '^[sS]') { Write-Host "Non segnata: non e' cambiato niente."; exit 0 }
  }
  $Note = ($Note -replace '\|', '/').Trim()
  $nome = 'funzionante-' + (Get-Date -Format 'yyyy-MM-dd')
  $n = 2; $base = $nome; $nomi = @(Funzionanti | ForEach-Object Nome)
  while ($nomi -contains $nome) { $nome = "$base-$n"; $n++ }
  $et = Etichetta 'HEAD'
  $msg = if ($Note) { "$et - $Note" } else { "$et - provata sul PC vero" }
  $commit = (& $git rev-parse --short=10 HEAD).Trim()
  if (-not (Test-Path $ELENCO)) { [IO.File]::WriteAllText($ELENCO, "# Versioni provate sul PC vero: nome | commit | data | nota`r`n", (New-Object Text.UTF8Encoding $false)) }
  [IO.File]::AppendAllText($ELENCO, "$nome | $commit | $(Get-Date -Format 'yyyy-MM-dd HH:mm') | $msg`r`n", (New-Object Text.UTF8Encoding $false))
  G add -- $ELENCO
  G commit -q -m "Segnata come funzionante: $nome ($et)"
  Write-Host "Segnata come funzionante: $nome  ($msg)" -ForegroundColor Green
  Write-Host "Ora in GitHub Desktop: Push origin." ; exit 0
}

if ($Torna) {
  $tutte = @(Funzionanti)
  if (-not $A) { if (-not $tutte) { throw "Non c'e' ancora nessuna versione segnata come funzionante." }; $A = $tutte[0].Nome }
  # -A puo' essere il nome dell'elenco (funzionante-...) oppure un codice di commit
  $voce = $tutte | Where-Object Nome -eq $A | Select-Object -First 1
  $rif = if ($voce) { $voce.Commit } else { $A }
  & $git rev-parse --verify --quiet "$rif^{commit}" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Non trovo la versione '$A'." }
  $et = Etichetta $rif; $ora = Etichetta 'HEAD'
  Write-Host "Rimetto le pagine come in $A ($et). Adesso c'e' $ora." -ForegroundColor Cyan
  # tutto come nella versione scelta...
  G read-tree -u --reset $rif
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
foreach ($v in $f) { "   {0,-26} {1}  {2}" -f $v.Nome, $v.Data, $v.Nota }
""
Write-Host "ULTIME MODIFICHE (la prima e' quella di adesso)" -ForegroundColor Cyan
& $git log -15 --date=format:'%d/%m %H:%M' --pretty='format:   %h  %ad  %s%d'
""
""
Write-Host "Versione in pc.html adesso: $(Etichetta 'HEAD')"
if ($sporchi) { Write-Host "Attenzione: ci sono modifiche non ancora salvate con Commit." -ForegroundColor Yellow }
