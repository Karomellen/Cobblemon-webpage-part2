# Cobblemon Part 2 event page
 
Event page for our Cobblemon Part 2 server: intro screen, announcements, newspaper archive, rules, support and live online status.
 
> **Disclaimer**
> This is a fan-made, non-commercial event page. No profit is made from it.
> Pokemon and its sprites belong to Nintendo, Creatures Inc., GAME FREAK inc. and The PokÃ©mon Company. Minecraft belongs to Mojang Studios and Microsoft. Cobblemon is made by the Cobblemon team.
> This page is not affiliated with or endorsed by any of them. The sprites are small decorations only and are not covered by this project's license.
> If you are a rights holder and want something removed, contact karoline.rasmussenroed@gmail.com and it will be taken down.
 
## Run locally
 
 
```
npm install
npm run server
npm run dev
```

Copy `.env.example` to `.env` and fill in the server settings. Apply `supabase/schema.sql` in the Supabase SQL editor. For existing Supabase projects, also apply [`supabase/migrations/20261201_archive_image_upload_limit.sql`](./supabase/migrations/20261201_archive_image_upload_limit.sql) to raise the archive image bucket limit to 8 MB. Keep the Supabase service role key and Discord bot token private.

Register `/archive` with `npm run register:commands`, then invite the bot with the `bot` and `applications.commands` scopes. It needs permission to view and send messages and embed links in the archive channel. Only the configured Cobblemon role can upload; the uploader's Discord server name, avatar and current UTC date are assigned automatically, and the name links to their profile. The only required inputs are subtext and image. Images are limited to 8 MB; under 1 MB is recommended. The archive filters by uploader and date, starts with the 3 newest entries, reveals 3 more at a time up to 12, then paginates. The Christmas calendar retrieves profile avatars for its listed Discord IDs through the bot. Deleting the bot's archive post removes its entry and image.

To preview the Christmas calendar locally, run `npm run dev` and open `http://localhost:5173/home?calendar-preview=1`. All doors are ready to open in this development-only preview; refresh to reset them. Normal visitors use their local date, and opened gifts are remembered in their browser. Calendar data is bundled with the site, so hiding future gifts in the interface is not a security guarantee.

Calendar wrapping images are listed in `WRAPS` in `src/lib/calendar-doors.js`. Edit the list to swap or add images; changing it also changes the deterministic day assignments. Use optimized, tileable images where possible.

## Deploy

Host the site on Netlify and the API/bot on an always-on Node host. Set the server environment variables from `.env.example`, adding the Netlify site URL to `CLIENT_ORIGIN`. Set Netlify's `VITE_API_BASE` to the API host URL, then build with `npm run build`.

### Admin announcements

Apply `supabase/schema.sql` in the Supabase SQL editor to create the announcements table. If the table is empty, the script inserts the welcome and Grand Opening announcements. Netlify Functions use the existing Supabase project to load and publish announcements. Set these variables in the Netlify site environment, then redeploy:

- `ADMIN_PASSWORD`: the admin login password (keep it server-side; do not use a `VITE_` prefix).
- `ADMIN_SESSION_SECRET`: a private, randomly generated secret used to sign 12-hour admin sessions.
- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role key. Keep it private; Functions use it to access the announcements table.

To enable optional ZIP downloads on announcements, run [`supabase/migrations/20261130_announcement_downloads.sql`](./supabase/migrations/20261130_announcement_downloads.sql) in the existing Supabase project. ZIP uploads are limited to 50 MB.

The public announcement list is served by a Netlify Function. Admin creation, editing and deletion require a valid signed, HttpOnly cookie. The existing `VITE_API_BASE` remains for the separately hosted archive/status API.

### Archive comments and reactions

This feature uses the existing Supabase project: Archive photos and metadata are already stored there, and the Discord bot continues to add photos through the existing API. The browser uses Supabase Auth and Row Level Security for comments, reactions, and public counts.

Set it up in this order:

1. **Use the existing Supabase project.** Do not create a second project. In **Project Settings → API**, note the project URL and the public `anon`/publishable key.
2. **Create a Discord OAuth application.** In the Discord Developer Portal, create an application and copy its Client ID and Client Secret. Under **OAuth2 → Redirects**, add the callback shown by Supabase for Discord; it has this format:
   `https://<project-ref>.supabase.co/auth/v1/callback`
   This is the Discord callback, not the site URL.
3. **Enable Discord in Supabase.** Open **Authentication → Providers → Discord**, enable it, and enter the Discord Client ID and Client Secret.
4. **Allow the site return URLs in Supabase.** Under **Authentication → URL Configuration**, set the Site URL to the deployed Netlify site and add these Redirect URLs:
   - `http://localhost:5173/**`
   - `https://<your-netlify-site>.netlify.app/**`
   Add your custom domain too if the site uses one. OAuth returns the user to the page where they started login.
5. **Create the interaction tables and policies.** In Supabase **SQL Editor**, run [`supabase/migrations/20261129_archive_interactions.sql`](./supabase/migrations/20261129_archive_interactions.sql) after the existing [`supabase/schema.sql`](./supabase/schema.sql), then run [`supabase/migrations/20261201_calendar_reactions.sql`](./supabase/migrations/20261201_calendar_reactions.sql) and [`supabase/migrations/20261204_custom_reactions.sql`](./supabase/migrations/20261204_custom_reactions.sql). The last migration is also required for existing installations before deploying the custom reaction picker; it preserves existing reactions.
6. **Add moderators by Discord user ID.** In Discord, enable Developer Mode, right-click each moderator, and choose **Copy User ID**. Run this in the SQL Editor for each ID:
   ```sql
   insert into public.archive_admins (discord_user_id)
   values ('YOUR_NUMERIC_DISCORD_USER_ID')
   on conflict do nothing;
   ```
7. **Add the browser variables in Netlify.** Under **Site configuration → Environment variables**, add these for the site build:
   - `VITE_SUPABASE_URL` — the project URL from step 1.
   - `VITE_SUPABASE_ANON_KEY` — the public anon/publishable key from step 1.
   For local development, set the same two values in an ignored `.env.local` file. The anon key is intended for browser use; **never** put `SUPABASE_SERVICE_ROLE_KEY` in a `VITE_` variable or browser code.
8. **Redeploy the Netlify site** so Vite includes the new browser variables, then test Discord login, reaction toggles, comments, and the moderator delete action.

The existing server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` remain in use for the Discord bot and announcement functions. This does not change the current password-based announcement admin login. To migrate that separately, add each moderator's Discord user ID to `archive_admins`, then update the announcement UI and Netlify functions to accept and verify Supabase Auth sessions and check `is_archive_admin()` before removing the old password/session functions and their environment variables. Until that separate change is made, the new admin-ID list only controls Archive comment moderation.

Run `npm test` for admin authentication, announcement validation, and archive tests.

The shared reaction picker uses the ordered `EMOTES` array in [`src/lib/reaction-emotes.js`](./src/lib/reaction-emotes.js). Keep emote IDs stable when replacing images; older reactions remain visible even if an emote is removed from the picker.
## Credits
 
PokÃ©mon sprites: Nintendo, Creatures Inc., GAME FREAK inc., The PokÃ©mon Company.
Cobblemon: the Cobblemon team. Minecraft: Mojang Studios and Microsoft.
Pixelify Sans: Google Fonts (SIL Open Font License).
 
