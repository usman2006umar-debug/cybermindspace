# Cyber Learning — SEO Optimized Project

This project includes technical and on-page SEO improvements for:
https://cybermindspace-zeta.vercel.app/

## SEO changes included
- Search-friendly homepage title and meta description.
- Viewport, robots, author, theme-color and keyword metadata.
- Canonical URL for the homepage.
- Open Graph and Twitter Card metadata with a 1200×630 PNG preview image.
- WebSite, EducationalOrganization and FAQPage JSON-LD structured data.
- XML sitemap and robots.txt sitemap declaration.
- SVG favicon.
- Vercel security response headers.
- Explicit accessible label for the lesson search field and a keyboard skip link.
- Compressed lesson images, lazy loading for non-hero images, and eager/high-priority loading for the hero image.
- Dynamic title/description and structured metadata updates when an article is opened in the client.

## Deploy to Vercel
1. Extract this ZIP file.
2. Upload the project files and folders to the root of your GitHub repository (do not upload the ZIP as a single file).
3. Commit and push the changes.
4. In Vercel, make sure the project is connected to that GitHub repository.
5. Vercel should use the existing settings: Build Command `npm run build`, Output Directory `dist`.
6. Wait for deployment to finish, then check:
   - https://cybermindspace-zeta.vercel.app/robots.txt
   - https://cybermindspace-zeta.vercel.app/sitemap.xml
   - https://cybermindspace-zeta.vercel.app/favicon.svg
   - https://cybermindspace-zeta.vercel.app/og-cyber-learning.png

## Important indexing limitation
The current application is a client-rendered single-page app. Lessons open by changing React state and do not have their own stable, crawlable URL routes or server-rendered HTML pages. The sitemap therefore lists the homepage only. For each lesson to be reliably indexed as its own search result, the app needs crawlable lesson URLs plus static prerendering or server-side rendering. This ZIP improves the homepage and the current technical SEO, but it cannot guarantee every third-party audit check or a 100% SEO score.

## Notes
- The site title/metadata are set for the current Vercel domain. If the domain changes, update the canonical, sitemap, robots, Open Graph and JSON-LD URLs.
- Re-run the SEO audit after deployment. Some audit tools cache old results; use a fresh scan.
- Search ranking and indexing are controlled by search engines and are not guaranteed by metadata alone.
