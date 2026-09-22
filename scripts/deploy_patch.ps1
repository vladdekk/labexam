$ErrorActionPreference = "Stop"
$key = "$env:USERPROFILE\.ssh\labexam_timeweb"
$scriptsDir = $PSScriptRoot
$server = "root@188.225.74.94"

# Windows scp.exe corrupts paths that contain Cyrillic characters (your username/project
# folder both do). Work around it by staging the two files in a plain-ASCII folder first.
$staging = "D:\labexam_deploy"
New-Item -ItemType Directory -Force -Path $staging | Out-Null
Copy-Item (Join-Path $scriptsDir "apply_prod_merge.cjs") (Join-Path $staging "apply_prod_merge.cjs") -Force
Copy-Item (Join-Path $scriptsDir "_merge_patch_rows.json") (Join-Path $staging "_merge_patch_rows.json") -Force

Write-Host "1/3: uploading apply_prod_merge.cjs..."
scp -i $key "$staging\apply_prod_merge.cjs" "${server}:/var/www/labexam/scripts/"

Write-Host "2/3: uploading _merge_patch_rows.json..."
scp -i $key "$staging\_merge_patch_rows.json" "${server}:/var/www/labexam/scripts/"

Write-Host "3/3: applying patch on server..."
ssh -i $key $server "cd /var/www/labexam && node scripts/apply_prod_merge.cjs"

Write-Host ""
Write-Host "Done. If you see 'Applied 192 rows' above, it worked." -ForegroundColor Green
