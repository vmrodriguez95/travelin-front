declare global {
  interface Window {
    __travelinGoogleMapsInit?: () => void
    google?: any
  }
}

let googleMapsPromise: Promise<any> | null = null

export function loadGoogleMapsApi(apiKey: string) {
  if (!apiKey) {
    return Promise.reject(new Error('Google Maps API key is required'))
  }

  if (window.google?.maps) {
    return Promise.resolve(window.google)
  }

  if (googleMapsPromise) {
    return googleMapsPromise
  }

  googleMapsPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById('google-maps-api')

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.google))
      existingScript.addEventListener('error', () => reject(new Error('Google Maps API failed to load')))
      return
    }

    window.__travelinGoogleMapsInit = () => {
      resolve(window.google)
      delete window.__travelinGoogleMapsInit
    }

    const script = document.createElement('script')
    script.id = 'google-maps-api'
    script.async = true
    script.defer = true
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&callback=__travelinGoogleMapsInit`
    // A failed script is removed so the next attempt adds a fresh one instead
    // of waiting for a load event that will never come.
    script.onerror = () => {
      script.remove()
      delete window.__travelinGoogleMapsInit
      googleMapsPromise = null
      reject(new Error('Google Maps API failed to load'))
    }

    document.head.appendChild(script)
  })

  return googleMapsPromise
}
