# Security

Use [private vulnerability reporting](https://github.com/orithellama/emberwake/security/advisories/new) when available. Follow the [security guide](play-web/SECURITY.md) for game, account, server and deployment reports. Please include the affected client, operating system and version. Keep keys, session cookies, sign-in links and player data out of reports and public issues.

The iPhone client connects to the hosted game over HTTPS and uses the same server-side gameplay and login rules as the browser. No Supabase, Fly, Resend or other operator credentials belong in the app.
