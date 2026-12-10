<#
.SYNOPSIS
    Publishes dsh-chat-qa-outline: npm package, GitHub repository, and the awesome-dsh-plugin listing PR.

.DESCRIPTION
    Steps, each idempotent (re-running is safe):
      1. npm publish through pnpm (skipped without -NpmToken or with -SkipNpm)
      2. create the GitHub repository when it does not exist
      3. add the dsh-plugin topic
      4. push the local main branch
      5. fork awesome-dsh-plugin when needed
      6. commit data/plugins/<owner>__<repo>.yml on a branch of that fork
      7. open the pull request

    The token is passed as a parameter and never written to disk.
    Run it from anywhere; it operates on the folder containing this script.

.PARAMETER GitHubToken
    A GitHub fine-grained or classic token with `repo` scope (and `public_repo` is enough for a
    public listing PR). It is used both for the REST calls and as the push credential.

.PARAMETER NpmToken
    An npm Granular Access Token with read and write. Omit it (or pass -SkipNpm) to publish npm
    separately.

.EXAMPLE
    .\release.ps1 -GitHubToken gh_xxx -NpmToken npm_xxx

.EXAMPLE
    .\release.ps1 -GitHubToken gh_xxx -SkipNpm
#>
param(
    [Parameter(Mandatory = $true)][string] $GitHubToken,
    [string] $NpmToken = '',
    [string] $Owner = 'kldrgm718',
    [string] $Repo = 'dsh-chat-qa-outline',
    [switch] $SkipNpm,
    [switch] $SkipPr
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# Windows PowerShell 5.1 negotiates TLS 1.0/1.1 by default, which npm and the GitHub API both refuse.
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls11 } catch { }

$PackageDir = $PSScriptRoot
$Git = 'C:\Program Files\Git\cmd\git.exe'
$NodeExe = 'C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$PnpmCli = 'C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs'

if (-not (Test-Path $Git)) { throw "git not found at $Git" }
if (-not (Test-Path (Join-Path $PackageDir 'package.json'))) { throw "package.json not found in $PackageDir" }

$manifest = Get-Content (Join-Path $PackageDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$PackageName = $manifest.name
$Version = $manifest.version
$EntryFileName = ($Owner + '__' + $Repo + '.yml')
$EntryPath = 'data/plugins/' + $EntryFileName
$Branch = 'add-' + $Repo
$Upstream = 'awesome-dsh-plugin/awesome-dsh-plugin'

$Headers = @{
    Authorization           = 'Bearer ' + $GitHubToken
    Accept                  = 'application/vnd.github+json'
    'X-GitHub-Api-Version'  = '2022-11-28'
    'User-Agent'            = $Repo + '-release'
}

function Invoke-GitHub {
    param(
        [Parameter(Mandatory = $true)][string] $Method,
        [Parameter(Mandatory = $true)][string] $Path,
        [object] $Body = $null,
        [switch] $Allow404
    )
    $uri = 'https://api.github.com' + $Path
    try {
        $request = @{ Method = $Method; Uri = $uri; Headers = $Headers; UseBasicParsing = $true }
        if ($null -ne $Body) {
            $json = $Body | ConvertTo-Json -Depth 8 -Compress
            $request.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
            $request.ContentType = 'application/json; charset=utf-8'
        }
        return Invoke-RestMethod @request
    } catch {
        $status = 0
        $detail = ''
        try {
            $status = [int]$_.Exception.Response.StatusCode
            $stream = $_.Exception.Response.GetResponseStream()
            if ($null -ne $stream) {
                $reader = New-Object System.IO.StreamReader($stream)
                $detail = $reader.ReadToEnd()
                $reader.Dispose()
            }
        } catch { }
        if ($Allow404 -and $status -eq 404) { return $null }
        $message = 'GitHub ' + $Method + ' ' + $Path + ' failed (' + $status + '): ' + $_.Exception.Message
        if ($detail -ne '') { $message = $message + ' -> ' + $detail }
        throw $message
    }
}

function Write-Step([string] $Text) {
    Write-Host ''
    Write-Host ('== ' + $Text) -ForegroundColor Cyan
}

# Native commands write progress to stderr, and $ErrorActionPreference='Stop' turns that into a
# terminating error. Capture both streams and judge the exit code instead.
function Invoke-Git {
    param([Parameter(Mandatory = $true)][string[]] $Arguments)
    $combined = & $Git -C $PackageDir @Arguments 2>&1
    $code = $LASTEXITCODE
    if ($code -ne 0) {
        $text = ($combined | ForEach-Object { [string]$_ }) -join [Environment]::NewLine
        throw ('git ' + ($Arguments -join ' ') + ' failed (' + $code + '): ' + [Environment]::NewLine + $text)
    }
    return $combined
}

Write-Host ('Package: ' + $PackageName + '@' + $Version)
Write-Host ('Repo:    ' + $Owner + '/' + $Repo)

# ---------------------------------------------------------------- 1. npm
Write-Step '1/7 npm publish'
if ($SkipNpm) {
    Write-Host 'skipped (-SkipNpm)'
} elseif ([string]::IsNullOrWhiteSpace($NpmToken)) {
    Write-Host 'skipped (no -NpmToken)'
} else {
    $previous = $env:NODE_AUTH_TOKEN
    $env:NODE_AUTH_TOKEN = $NpmToken
    try {
        Push-Location $PackageDir
        $publishOutput = & $NodeExe $PnpmCli publish --no-git-checks 2>&1
        $publishCode = $LASTEXITCODE
        if ($publishCode -ne 0) {
            $publishText = ($publishOutput | ForEach-Object { [string]$_ }) -join [Environment]::NewLine
            throw ('pnpm publish failed (' + $publishCode + '):' + [Environment]::NewLine + $publishText)
        }
    } finally {
        Pop-Location
        $env:NODE_AUTH_TOKEN = $previous
    }
    Write-Host ('published ' + $PackageName + '@' + $Version) -ForegroundColor Green
}

# ---------------------------------------------------------------- 2. repository
Write-Step '2/7 GitHub repository'
$repoInfo = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/' + $Repo) -Allow404
if ($null -eq $repoInfo) {
    Invoke-GitHub -Method POST -Path '/user/repos' -Body @{
        name        = $Repo
        description = 'Session Q&A outline panel in the right Sidebar for DeepSeek Harness'
        private     = $false
        has_issues  = $true
        has_wiki    = $false
    } | Out-Null
    Write-Host ('created ' + $Owner + '/' + $Repo) -ForegroundColor Green
} else {
    Write-Host 'repository already exists'
}

# ---------------------------------------------------------------- 3. topic
Write-Step '3/7 dsh-plugin topic'
$topicInfo = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/' + $Repo + '/topics')
$topics = @()
if ($null -ne $topicInfo -and $null -ne $topicInfo.names) { $topics = @($topicInfo.names) }
if ($topics -notcontains 'dsh-plugin') {
    $topics += 'dsh-plugin'
    Invoke-GitHub -Method PUT -Path ('/repos/' + $Owner + '/' + $Repo + '/topics') -Body @{ names = $topics } | Out-Null
    Write-Host 'topic added'
} else {
    Write-Host 'topic already present'
}

# ---------------------------------------------------------------- 4. push
Write-Step '4/7 push main'
$pushUrl = 'https://x-access-token:' + $GitHubToken + '@github.com/' + $Owner + '/' + $Repo + '.git'
Invoke-Git -Arguments @('push', $pushUrl, 'HEAD:refs/heads/main') | Out-Null
$originUrl = 'https://github.com/' + $Owner + '/' + $Repo + '.git'
$remotes = Invoke-Git -Arguments @('remote')
if (@($remotes) -contains 'origin') {
    Invoke-Git -Arguments @('remote', 'set-url', 'origin', $originUrl) | Out-Null
} else {
    Invoke-Git -Arguments @('remote', 'add', 'origin', $originUrl) | Out-Null
}
Write-Host 'pushed' -ForegroundColor Green

if ($SkipPr) {
    Write-Step 'done (listing PR skipped)'
    return
}

# ---------------------------------------------------------------- 5. fork
Write-Step '5/7 fork ' + $Upstream
$fork = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/awesome-dsh-plugin') -Allow404
if ($null -eq $fork) {
    Invoke-GitHub -Method POST -Path ('/repos/' + $Upstream + '/forks') -Body @{ default_branch_only = $true } | Out-Null
    $fork = $null
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        Start-Sleep -Seconds 4
        $fork = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/awesome-dsh-plugin') -Allow404
        if ($null -ne $fork -and $null -ne $fork.default_branch) { break }
    }
    if ($null -eq $fork) { throw 'fork did not become ready' }
    Write-Host 'forked' -ForegroundColor Green
} else {
    Write-Host 'fork already exists'
}

# ---------------------------------------------------------------- 6. entry commit
Write-Step '6/7 commit ' + $EntryPath
$baseRef = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/awesome-dsh-plugin/git/ref/heads/main')
$baseSha = $baseRef.object.sha
$branchRef = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/awesome-dsh-plugin/git/ref/heads/' + $Branch) -Allow404
if ($null -eq $branchRef) {
    Invoke-GitHub -Method POST -Path ('/repos/' + $Owner + '/awesome-dsh-plugin/git/refs') -Body @{
        ref = 'refs/heads/' + $Branch
        sha = $baseSha
    } | Out-Null
    Write-Host ('branch ' + $Branch + ' created')
} else {
    Write-Host ('branch ' + $Branch + ' already exists')
}

$entrySource = Join-Path $PackageDir 'docs/marketplace-entry.yml'
if (-not (Test-Path $entrySource)) { throw ('missing ' + $entrySource) }
$entryBase64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($entrySource))

$existingEntry = Invoke-GitHub -Method GET -Path ('/repos/' + $Owner + '/awesome-dsh-plugin/contents/' + $EntryPath + '?ref=' + $Branch) -Allow404
$commitBody = @{
    message = 'Add ' + $Owner + '/' + $Repo
    content = $entryBase64
    branch  = $Branch
}
if ($null -ne $existingEntry) { $commitBody['sha'] = $existingEntry.sha }
Invoke-GitHub -Method PUT -Path ('/repos/' + $Owner + '/awesome-dsh-plugin/contents/' + $EntryPath) -Body $commitBody | Out-Null
Write-Host 'entry committed' -ForegroundColor Green

# ---------------------------------------------------------------- 7. pull request
Write-Step '7/7 pull request'
$prBody = @"
Adds ``$Owner/$Repo`` under ``session``.

**What it does.** A page-type tab in the right Sidebar that lists every turn of the current Session with its full question and final answer. The turn skeleton comes from the existing ``turnOutline`` Session projection, so turns outside the loaded window are listed immediately; the text is paged out of the Session history Remote (``remote.session.events`` / ``page``) and folded with the same boundary rules the projection uses. Read-only: no network, no file access, no session writes.

**Install.** ``dsh plugin add $PackageName``

**Known limits.** Paging stops after 400 history pages (older turns fall back to the projection's previews), and there is no click-to-scroll because no public API exposes turn navigation to plugins.

**Manifest.** ``package.json`` declares ``dsh.bundle.patch`` (``./cordis.patch.yml``) and ``dsh.client`` (web).
"@

$existingPr = Invoke-GitHub -Method GET -Path ('/repos/' + $Upstream + '/pulls?state=open&head=' + $Owner + ':' + $Branch) -Allow404
if ($null -ne $existingPr -and @($existingPr).Count -gt 0) {
    $prNumber = @($existingPr)[0].number
    Write-Host ('open pull request already exists: #' + $prNumber)
    Write-Host (@($existingPr)[0].html_url)
} else {
    $pr = Invoke-GitHub -Method POST -Path ('/repos/' + $Upstream + '/pulls') -Body @{
        title = 'Add ' + $Owner + '/' + $Repo
        head  = $Owner + ':' + $Branch
        base  = 'main'
        body  = $prBody
    }
    Write-Host ('pull request opened: ' + $pr.html_url) -ForegroundColor Green
}

Write-Host ''
Write-Host 'Finished.' -ForegroundColor Green
Write-Host 'Note: the listing CI requires the repository to be at least 1 day old.'
Write-Host 'If it goes red with "less than a day old", the gate re-runs by itself; no push needed.'