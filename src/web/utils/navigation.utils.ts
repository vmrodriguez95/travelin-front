// Every view of the simulator, keyed by name, pointing at its page. The views
// link to each other through this map so that the dummy content can be walked
// like the real app. A key must match the `tag` of a composition's meta.
export const SIMULATOR_ROUTES = {
  login: '/simulator/login',
  register: '/simulator/register',
  verify: '/simulator/verify',
  resetPassword: '/simulator/reset-password',
  newPassword: '/simulator/new-password',
  home: '/simulator/home',
  notifications: '/simulator/notifications',
  passport: '/simulator/passport',
  achievements: '/simulator/achievements',
  achievement: '/simulator/achievement-page',
  profile: '/simulator/profile',
  profileEdit: '/simulator/profile-edit',
  friends: '/simulator/friends',
  tripList: '/simulator/trip-list',
  newTrip: '/simulator/new-trip',
  itinerary: '/simulator/itinerary-list',
  poiList: '/simulator/poi-list',
  vault: '/simulator/vault',
  newPoi: '/simulator/new-poi',
  newHotel: '/simulator/new-hotel',
  newTransport: '/simulator/new-transport',
  newNote: '/simulator/new-notes',
  newReminder: '/simulator/new-reminder'
} as const

// The form view that creates (or, in the simulator, edits) each kind of POI.
export const POI_FORM_ROUTES: Record<string, string> = {
  poi: SIMULATOR_ROUTES.newPoi,
  poi_hotel: SIMULATOR_ROUTES.newHotel,
  poi_transport: SIMULATOR_ROUTES.newTransport,
  poi_note: SIMULATOR_ROUTES.newNote,
  poi_reminder: SIMULATOR_ROUTES.newReminder
}

// A static site cannot answer a POST, so the simulated forms are sent with GET
// to the view that the real app would show after them.
export const SIMULATED_FORM_METHOD = 'GET'
