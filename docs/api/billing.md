# Billing API

Base path: `/api/v1/billing`

- `POST /invoices/enrollment/:enrollmentId` - create or return the enrollment invoice
- `POST /invoices/:invoiceId/payments` - record a completed cash, card, UPI, bank transfer or cheque payment
- `GET /learners/:learnerId/balance` - derived outstanding balance

Course invoices use the enrollment's `fee_agreed_paise` snapshot. GST-inclusive amounts are split into taxable, CGST and SGST using an 18% default. Government fees remain outside GST and are unsupported by this first invoice flow. Balances come from `v_invoice_balance`, not stored totals.

Additional endpoints:

- `POST /invoices/:invoiceId/fees` - add government, licence service or other invoice items
- `GET /invoices/:invoiceId` - print-ready invoice detail with items, balance, payments and schedule
- `GET /invoices-overdue` - overdue invoice balances
- `POST /refresher-lessons/:lessonId` - charge a refresher lesson at the enrollment/course snapshot

- `POST /invoices/:invoiceId/pay-now` - learner or guardian pays their own invoice by UPI
- `POST /invoices/:invoiceId/schedule` - create an instalment
- `GET /invoices/:invoiceId/schedule` - list instalments
- `POST /payments/:paymentId/refunds` - partially or fully refund a payment
- `POST /extra-lessons/:lessonId` - add an extra lesson charge using the enrollment snapshot
