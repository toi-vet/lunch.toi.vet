# Requirements Verification Questions

I've analyzed your answers and have a few follow-up questions to resolve ambiguities before generating the requirements document.

Please fill in the letter choice after each [Answer]: tag.

---

## Question 1 — Upload/Update Protection (Important)

You selected "no authentication needed" (Q6) but also want a way to upload menu pictures for OCR (Q7).
Someone needs to be able to update the menu. How should the upload endpoint be protected?

A) Simple API key/secret in the upload request (e.g., an Authorization header with a shared secret — suitable for internal tools)
B) IP allowlist — only specific IPs (e.g., office network) can hit the upload endpoint
C) Allow anyone to upload (fully public upload — no protection)
D) Other (please describe after [Answer]: tag below)

[Answer]: D, I think we should have some auth for the admin functions indeed

---

## Question 2 — OCR Service/Approach

Which OCR/image-understanding service should be used to extract menu data from the uploaded image?

A) Cloudflare Workers AI (built-in vision/multimodal model — keeps everything within CF ecosystem)
B) OpenAI GPT-4o / GPT-4 Vision (API call from the Worker — best accuracy for structured extraction)
C) Google Cloud Vision API (industry-standard OCR)
D) Other (please describe after [Answer]: tag below)

[Answer]: D, can we do it locally on the device uploading the image with a javascript library or something?

---

## Question 3 — Menu Data Storage in Cloudflare

Where should the extracted menu data be stored within the Cloudflare ecosystem?

A) Cloudflare KV (key-value store — simple, fast reads, fits well for "current week menu" lookups)
B) Cloudflare D1 (SQLite database — better for structured queries, historical menus)
C) Both: R2 for the original images + KV for the extracted/parsed menu data
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## Question 4 — What is Displayed to Users

After OCR extraction, what should the web page show visitors?

A) The extracted menu data as structured text/HTML (clean, readable format)
B) The original uploaded image (simple, no parsing needed on the frontend)
C) Both: the original image AND the extracted structured text side by side
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 5 — Menu Schedule

Should the app only show the current week's menu, or also allow viewing past/future menus?

A) Current week only (simplest — always show the most recently uploaded menu)
B) Current + upcoming week (useful to plan ahead)
C) Full history — allow browsing past menus by date
D) Other (please describe after [Answer]: tag below)

[Answer]: B, but i'd like to keep the history in the database for analysis later
