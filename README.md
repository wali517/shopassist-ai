# ShopAssist AI

Full-stack Next.js 16 e-commerce storefront, admin portal, and AI customer support assistant backed by MongoDB and Mongoose.

## Local Development

1. Copy `.env.example` to `.env.local` and fill in your private values:
   - **Required:** `MONGODB_URI`, `NEXTAUTH_SECRET`, `ADMIN_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`
   - **Optional:** `OPENAI_API_KEY`, `OPENAI_MODEL`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`
2. Install dependencies and start the development server:

```bash
npm install
npm run dev
```

3. Run verification checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Vercel Production Deployment

1. Open **Vercel Project Settings → Environment Variables**.
2. Add the required variables for **Production** (and **Preview** / **Development** as needed):
   - `MONGODB_URI` — complete MongoDB Atlas connection string (`mongodb+srv://...`)
   - `NEXTAUTH_SECRET` — long random secret
   - `ADMIN_SECRET` — long random secret for admin JWT cookies
   - `NEXTAUTH_URL` — your deployed `https://` URL
   - `NEXT_PUBLIC_APP_URL` — your deployed `https://` URL
3. Add optional integrations (`OPENAI_API_KEY`, `OPENAI_MODEL`, Stripe, Email) as needed.
4. In **MongoDB Atlas → Network Access**, ensure the deployed Vercel environment can reach the cluster, and confirm the database user has read/write permissions for the target database.
5. Save and redeploy.
