$ErrorActionPreference = "Stop"
$key = "$env:USERPROFILE\.ssh\labexam_timeweb"
$server = "root@188.225.74.94"

Write-Host "Deploying code + running data migrations on the server..."
ssh -i $key $server "cd /var/www/labexam && git pull && npm ci && npm run build && node scripts/renumber_tasks.cjs data/app.db && node scripts/fix_filename_encoding.cjs data/app.db && node scripts/import_task14.cjs data/app.db && node scripts/link_task_images.cjs data/app.db && pm2 restart labexam"

Write-Host ""
Write-Host "Done. Check the output above for 'Final distribution' (renumber) and no errors from the build/restart steps." -ForegroundColor Green
