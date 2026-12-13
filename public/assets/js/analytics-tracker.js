(function() {
  // Exclude dashboard traffic from analytics
  if (window.location.pathname.startsWith('/analytics')) {
    return;
  }

  try {
    // Generate an anonymous visitor ID and store in localStorage
    let visitorId = localStorage.getItem('bu_vid');
    if (!visitorId) {
      visitorId = 'vid_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('bu_vid', visitorId);
    }

    const payload = {
      visitor_id: visitorId,
      path: window.location.pathname
    };

    const endpoint = '/.netlify/functions/track';
    const data = JSON.stringify(payload);
    
    // Prefer sendBeacon for unblocking page unloads, otherwise fallback to fetch
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, data);
    } else {
      fetch(endpoint, {
        method: 'POST',
        body: data,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true
      }).catch(e => {
        // Silently fail on client to avoid console spam
      });
    }
  } catch (error) {
    // Fail silently (e.g., if localStorage is blocked by privacy settings)
  }
})();
