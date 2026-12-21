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
