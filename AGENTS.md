# Workbench Deployment Protocol

After making and validating changes to this workbench:

1. Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\sync-workbench.ps1`.
2. Confirm the script builds successfully, commits the changes, and pushes `main`.
3. Confirm the latest Netlify deploy is ready for the pushed commit.

Never commit `.env`, personal access tokens, Supabase secret/service-role keys, or DeepSeek API keys.
