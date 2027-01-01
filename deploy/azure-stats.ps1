# Stockage de la mesure d'audience (à lancer une fois, après azure-setup.ps1).
# Crée un compte de stockage et sa table, puis donne sa clé à l'API du site (réglage STATS_STORAGE).
# Prérequis : az login, puis choisir l'abonnement (az account set -s <id>).
param(
  [string]$ResourceGroup = "rg-clochepied",
  [string]$Name          = "swa-clochepied",
  [string]$Storage       = "stclochepied",   # unique dans tout Azure ; si modifié, l'adapter aussi dans api/stats.js
  [string]$Location      = "westeurope"
)
$ErrorActionPreference = "Stop"
function Assert-Az([string]$Step) { if ($LASTEXITCODE -ne 0) { throw "Échec : $Step" } }

az storage account create -n $Storage -g $ResourceGroup -l $Location --sku Standard_LRS --kind StorageV2 `
  --min-tls-version TLS1_2 --https-only true --allow-blob-public-access false | Out-Null
Assert-Az "création du compte de stockage"

$connection = az storage account show-connection-string -n $Storage -g $ResourceGroup --query connectionString -o tsv
Assert-Az "lecture de la clé"

az storage table create -n stats --connection-string $connection | Out-Null
Assert-Az "création de la table"

az staticwebapp appsettings set -n $Name -g $ResourceGroup --setting-names "STATS_STORAGE=$connection" | Out-Null
Assert-Az "réglage STATS_STORAGE"

Write-Host "Mesure d'audience prête. Lecture : npm run stats"
