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
//BLIND(W6): the week 5 backend has only the week 1 skeleton `StoreController` (hard-coded mock data, legacy NEW/PREPARING/DELIVERED statuses).
//The paths below follow that skeleton; they are the ONLY place to change when the real week 6 backend arrives (e.g. if it moves to /menu and /orders).
export const menuItemsUrl = () => "/store/products";//skeleton: GET + POST exist
export const menuItemUrl = (id: string) => `/store/products/${id}`;//BLIND(W6): PATCH / DELETE do not exist on the backend yet
export const ordersUrl = () => "/store/orders";//skeleton: GET (queue) + POST exist
export const orderStatusUrl = (id: string) => `/store/orders/${id}/status`;//skeleton: PATCH exists, but takes no body (BLIND(W6): body is { status })

//The balance journal (balance_ledger) is a REAL week 5 endpoint: ADMIN only, { items, total, page, limit }
export const balanceTransactionsUrl = () => "/payments/transactions";

