# Pages

The text of these pages. Change a file, then commit and push.

| File | Page |
| --- | --- |
| `about.md` | `lensandlayers.in/about` (the team below it comes from `src/team.ts`) |
| `careers.md` | `lensandlayers.in/careers` |
| `services/seo.md` and the others | `lensandlayers.in/services/seo` and so on |

At the top of each file:

- `title`: the big heading, and the title on Google. Put the main keyword and "in Bangalore" here.
- `description`: the line under the heading, and the text under the title on Google. Keep it under about 155 letters.

Everything below the second `---` is the page. Bold, links and headings work the same way as in
the blog: see `blog/README.md`.

**Careers page:** `heading` is the big line and `description` is the text under it. To post a job, write it below
the second `---`, starting with a heading such as `## Video Editor`.

**Change the email for job applications:** edit `careersEmail` in `src/data.ts`.

**Add a service:** add it to the list in `src/data.ts`, then create `services/<its id>.md` here.
