# Blog

Each file in `blog/posts` is one blog post. You only ever need to touch that folder.

## Add a post

1. Copy any file in `blog/posts` and rename it. The file name becomes the address:
   `product-photography-tips.md` is published at `lensandlayers.in/blogs/product-photography-tips`.
   Use small letters, numbers and dashes only.
2. Change the details at the top, between the two `---` lines:

   ```
   ---
   title: Product Photography Tips for Online Stores
   description: One or two sentences. Google shows this under the title.
   date: 2026-12-04
   keywords: product photography Bangalore, ecommerce photography
   imageAlt: What the photo shows
   ---
   ```

   `title`, `description` and `date` are needed. Delete the other lines if you don't use them.
   **Photo:** put it in `blog/blog-images`, named like the post: `product-photography-tips.webp`.
   Make it 16:9 (about 1600 × 900). `imageAlt` describes it for Google and screen readers. No photo? The post simply has none.
3. Write the post below the second `---`.
4. Commit and push. The page, the list at `/blogs` and the sitemap update on their own.

To edit a post, change its file. To remove one, delete its file. Renaming a file changes its
address, so old links to it stop working.

## Formatting

| To get | Type |
| --- | --- |
| **Bold** | `**bold text**` |
| Link | `[text](https://lensandlayers.in/)` |
| **Bold keyword link** | `**[ad agency in Bangalore](https://lensandlayers.in/)**` |
| Heading | `## Heading` |
| Smaller heading | `### Heading` |
| Bullet list | `- item` on each line |
| Photo | `![what it shows](/blog-images/photo.webp)` |

Leave an empty line between paragraphs. Put photos in `blog/blog-images`; photos linked from other websites are blocked by the site's security rules.

## Pages you can link keywords to

| Topic | Address |
| --- | --- |
| Home | `https://lensandlayers.in/` |
| Digital marketing | `https://lensandlayers.in/services/digital-marketing` |
| SEO | `https://lensandlayers.in/services/seo` |
| Social media | `https://lensandlayers.in/services/social-media` |
| Product photography | `https://lensandlayers.in/services/product-photography` |
| Video editing | `https://lensandlayers.in/services/video-editing` |
| Graphic design | `https://lensandlayers.in/services/graphic-design` |
| Ads campaigns | `https://lensandlayers.in/services/ads-campaign` |
| CGI ads | `https://lensandlayers.in/services/cgi-ads` |
| Websites | `https://lensandlayers.in/services/web-creation` |
| About us | `https://lensandlayers.in/about` |
| Contact | `https://lensandlayers.in/#contact` |

## Preview on your computer

Run `npm run dev` and open the address it prints, followed by `/blogs`.

The look and the code behind these pages are in `src/static`.
