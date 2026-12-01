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

//week 5: sessions and cashier
//[BLIND-W5] Marker convention: every "[BLIND-W5]" comment in admin/src marks code written WITHOUT a real backend (it is still a week 4 stub there)
//Exists at the backend only as a mock(hard code):
export const sessionsUrl = () => "/sessions";//journal: active + finished
export const activeSessionsUrl = () => "/sessions/active";
export const sessionStartUrl = () => "/sessions/start";
export const sessionStopUrl = (id: string) => `/sessions/${id}/stop`;
export const sessionExtendUrl = (id: string) => `/sessions/${id}/extend`;
export const sessionRelocateUrl = (id: string) => `/sessions/${id}/relocate`;
//[BLIND-W5] Do not exist at the backend:
export const sessionPauseUrl = (id: string) => `/sessions/${id}/pause`;
export const sessionResumeUrl = (id: string) => `/sessions/${id}/resume`;
export const sessionReceiptUrl = (id: string) => `/sessions/${id}/receipt`;
