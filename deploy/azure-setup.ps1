# Création des ressources Azure pour Cloche-Pied (à lancer une fois).
# Prérequis : az login, puis choisir l'abonnement (az account set -s <id>).
param(
  [string]$ResourceGroup = "rg-clochepied",
  [string]$Name          = "swa-clochepied",
  [string]$Location      = "westeurope",
  [string]$Domain        = "clochepied.jalex.fr"
)
$ErrorActionPreference = "Stop"

az group create -n $ResourceGroup -l $Location | Out-Null
az staticwebapp create -n $Name -g $ResourceGroup -l $Location --sku Free | Out-Null

$host_ = az staticwebapp show -n $Name -g $ResourceGroup --query defaultHostname -o tsv
$token = az staticwebapp secrets list -n $Name -g $ResourceGroup --query "properties.apiKey" -o tsv

Write-Host "`nURL par défaut : https://$host_"
Write-Host "1) Ajouter le secret GitHub AZURE_STATIC_WEB_APPS_API_TOKEN :"
Write-Host "   gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --repo kreestof1/game-cloche-pied --body <token>"
Write-Host "2) DNS jalex.fr : CNAME  clochepied  ->  $host_"
Write-Host "3) Puis : az staticwebapp hostname set -n $Name -g $ResourceGroup --hostname $Domain"

# Pose le secret directement si gh est disponible (le token n'est pas affiché)
if (Get-Command gh -ErrorAction SilentlyContinue) {
  $token | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --repo kreestof1/game-cloche-pied
  Write-Host "Secret GitHub posé."
}
