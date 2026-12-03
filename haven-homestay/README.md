# Haven House: Premium Homestay (React + Vite + Tailwind)
npm install && npm run dev
- Routes: `/` (all sections), `/booking`, `/privacy`, `/terms`. Nav links scroll to sections.
- Data and fees: `src/data.js`. Booking state and price maths: `src/ctx.jsx`.
- Backend hooks: swap `ROOMS`/`BOOKED` for API calls; `BookingPage.submit()` and `LoginModal.submit()` are the integration points for bookings, payments and auth.
- Gallery uses crops of the single property photo. Replace entries in `GALLERY` with real shots.
