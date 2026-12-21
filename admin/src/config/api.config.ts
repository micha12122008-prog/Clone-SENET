export const postLoginUrl = () => "/auth/login";

//week 3: zones, place(/computers), tariffs
export const zonesUrl = () => "/zones";
export const zoneUrl = (id: string) => `/zones/${id}`;

export const placesUrl = () => "/computers";
export const placeUrl = (id: string) => `/computers/${id}`;
export const placeStatusUrl = (id: string) => `/computers/${id}/status`;

export const repairsUrl = () => "/computers/repairs";

export const tariffsUrl = () => "/tariffs";
export const tariffUrl = (id: string) => `/tariffs/${id}`;

//week 4: on-site booking і check-in
export const bookingsUrl = () => "/bookings";
export const bookingCheckInUrl = () => "/bookings/check-in";

//Searching for a client for a booking from the floor (ADMIN role is required)
export const usersUrl = () => "/users";

//week 5: sessions and cashier (SessionsController + PaymentsController of the backend)
export const sessionsUrl = () => "/sessions";//journal: active + finished
export const activeSessionsUrl = () => "/sessions/active";
export const sessionCheckInUrl = () => "/sessions/check-in";//start of the session from the booking
export const sessionStopUrl = (id: string) => `/sessions/${id}/stop`;
export const sessionPauseUrl = (id: string) => `/sessions/${id}/pause`;
export const sessionResumeUrl = (id: string) => `/sessions/${id}/resume`;
export const sessionExtendUrl = (id: string) => `/sessions/${id}/extend`;
export const sessionRelocateUrl = (id: string) => `/sessions/${id}/relocate`;
//The receipt lives in the payments module, not in sessions
export const receiptUrl = (sessionId: string) => `/payments/receipt/${sessionId}`;

//week 6: bar (menu + order queue) and the balance journal
//GET /store/menu -> { promo, categories, items }; POST /store/menu, PATCH + DELETE /store/menu/:id are ADMIN only
export const menuUrl = () => "/store/menu";
export const menuItemUrl = (id: string) => `/store/menu/${id}`;
//GET /store/orders is the ADMIN queue; POST creates an order in an active session; PATCH .../status moves new -> preparing -> issued
export const ordersUrl = () => "/store/orders";
export const orderStatusUrl = (id: string) => `/store/orders/${id}/status`;

//The balance journal (balance_ledger): ADMIN only, { items, total, page, limit }
export const balanceTransactionsUrl = () => "/payments/transactions";

//week 7: tournaments, the client card and the cash top-up
//GET /tournaments, POST /tournaments (create, ADMIN); GET /tournaments/:id returns the tournament with its ordered matches and applications
export const tournamentsUrl = () => "/tournaments";
export const tournamentUrl = (id: string) => `/tournaments/${id}`;
//PATCH .../matches/:matchId writes the score and the winner (ADMIN; the winner is `winnerName`, the name of a participant)
export const tournamentMatchUrl = (id: string, matchId: string) => `/tournaments/${id}/matches/${matchId}`;
//POST /tournaments/:id/matches adds a row to the ordered match list (ADMIN; the winner is empty until the admin writes it)
export const tournamentMatchesUrl = (id: string) => `/tournaments/${id}/matches`;

//The client card: GET /users/:id (ADMIN or the client himself); the search itself is `usersUrl()` with ?search= (week 4)
export const clientUrl = (id: string) => `/users/${id}`;
//The session history of one client for the card: GET /users/:id/sessions (ADMIN or the client himself), the same rows as GET /sessions
export const clientSessionsUrl = (id: string) => `/users/${id}/sessions`;

//Cash top-up from the club desk: ADMIN only, writes the same balance_ledger as the client's training top-up (isCashAdmin = true)
export const adminTopUpUrl = () => "/payments/admin-top-up";

//week 8: analytics (AnalyticsController of the backend, ADMIN only). The week 7 backend still returns the week-1 stubs here
//(zeros and "немає даних"), the aggregates arrive from the week 8 backend. Every shape that is not confirmed is marked `BLIND-W8`.
//GET /analytics/dashboard-summary: the live numbers of the dashboard widgets
export const analyticsSummaryUrl = () => "/analytics/dashboard-summary";
//GET /analytics/revenue?period=day|week|month|year (the stub knows day|week|month|custom; `year` is the one the ТЗ adds)
export const analyticsRevenueUrl = () => "/analytics/revenue";
//GET /analytics/utilization: the average load, the load of every zone and the peak hours
export const analyticsUtilizationUrl = () => "/analytics/utilization";
//GET /analytics/popular: the bar sales (`topProducts`)
export const analyticsPopularUrl = () => "/analytics/popular";
//BLIND-W8: GET /analytics/schedule?date=YYYY-MM-DD does NOT exist in the backend; the URL and the query are a guess (the schedule of zones and devices by hours)
export const analyticsScheduleUrl = () => "/analytics/schedule";
