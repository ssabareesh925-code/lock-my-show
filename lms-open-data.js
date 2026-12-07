
/* =====================================================
   LOCK MY SHOW — GLOBAL CINEMA DISCOVERY ENGINE
   Geocoding: OpenStreetMap Nominatim
   Cinema data: OpenStreetMap Overpass
===================================================== */

const LMSOpenData = (() => {

    const GEOCODER =
        "https://nominatim.openstreetmap.org/search";

    const OVERPASS_SERVERS = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.private.coffee/api/interpreter"
    ];

    const cache = new Map();

    // Escape HTML before rendering
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // Only allow safe external website links
    function safeURL(value) {
        try {
            const url = new URL(value);
            return ["https:", "http:"].includes(url.protocol)
                ? url.href
                : "";
        } catch {
            return "";
        }
    }

    // STEP 1: Find the requested city
    async function findCity(city) {

        const url = new URL(GEOCODER);

        url.searchParams.set("q", city);
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("limit", "1");
        url.searchParams.set("addressdetails", "1");

        const response = await fetch(url.toString());

        if (!response.ok) {
            throw new Error("City lookup service returned HTTP " +
                response.status);
        }

        const places = await response.json();

        if (!places.length) {
            throw new Error("City not found. Try another city name.");
        }

        const place = places[0];

        return {
            name: place.display_name,
            bbox: place.boundingbox
        };
    }

    // STEP 2: Search cinemas within the city boundaries
    async function fetchFromOverpass(bbox) {

        const [south, north, west, east] =
            bbox.map(Number);

        const bounds = `${south},${west},${north},${east}`;

        const query = `
[out:json][timeout:60];
(
  node["amenity"="cinema"](${bounds});
  way["amenity"="cinema"](${bounds});
  relation["amenity"="cinema"](${bounds});
);
out center tags;
`;

        let lastError;

        for (const server of OVERPASS_SERVERS) {

            try {

                const response = await fetch(server, {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/x-www-form-urlencoded"
                    },
                    body: "data=" + encodeURIComponent(query)
                });

                if (!response.ok) {
                    throw new Error("Server HTTP " +
                        response.status);
                }

                const data = await response.json();

                if (!Array.isArray(data.elements)) {
                    throw new Error("Invalid cinema data response");
                }

                return data.elements;

            } catch (error) {
                console.warn("Overpass server failed:", server, error);
                lastError = error;
            }
        }

        throw new Error(
            "All cinema data servers failed. " +
            (lastError?.message || "")
        );
    }

    // STEP 3: Format cinema information
    function normalizeCinema(item) {

        const tags = item.tags || {};

        const latitude = item.lat ?? item.center?.lat;
        const longitude = item.lon ?? item.center?.lon;

        const address = [
            tags["addr:housenumber"],
            tags["addr:street"],
            tags["addr:suburb"],
            tags["addr:city"],
            tags["addr:state"]
        ].filter(Boolean).join(", ");

        return {
            id: item.id,
            name: tags.name || tags.brand ||
                tags.operator || "Cinema",

            address: address || "Address not available",

            operator: tags.operator || "Independent",

            website: tags.website ||
                tags["contact:website"] || "",

            phone: tags.phone ||
                tags["contact:phone"] || "",

            latitude,
            longitude,

            map: `https://www.openstreetmap.org/${item.type}/${item.id}`,

            source: "OpenStreetMap"
        };
    }

    // STEP 4: Search cinemas
    async function searchCinemas(city) {

        if (!city || !city.trim()) {
            throw new Error("Enter a city name.");
        }

        const key = city.trim().toLowerCase();

        if (cache.has(key)) {
            return cache.get(key);
        }

        // First resolve city boundaries
        const location = await findCity(city.trim());

        // Then retrieve cinema locations
        const elements = await fetchFromOverpass(
            location.bbox
        );

        // Remove duplicates and invalid locations
        const unique = new Map();

        elements.forEach(item => {

            const cinema = normalizeCinema(item);

            if (
                cinema.latitude != null &&
                cinema.longitude != null &&
                cinema.name !== "Cinema"
            ) {
                unique.set(
                    item.type + "-" + item.id,
                    cinema
                );
            }
        });

        const cinemas = Array.from(unique.values())
            .sort((a, b) =>
                a.name.localeCompare(b.name)
            );

        cache.set(key, cinemas);

        return cinemas;
    }

    // STEP 5: Display cinema cards
    function render(cinemas, container) {

        if (!container) return;

        if (!cinemas.length) {

            container.innerHTML = `
                <div class="lms-empty">
                    <h3>No mapped cinemas found</h3>
                    <p>
                        OpenStreetMap currently has no matching
                        cinema listings for this location.
                        Try another city.
                    </p>
                </div>
            `;

            return;
        }

        container.innerHTML = cinemas.map(cinema => {

            const website = safeURL(cinema.website);

            return `
                <article class="lms-cinema-card">

                    <div class="lms-cinema-icon">🎬</div>

                    <div class="lms-cinema-info">
                        <h3>${escapeHTML(cinema.name)}</h3>

                        <p>${escapeHTML(cinema.address)}</p>

                        <small>
                            PUBLIC DATA · OPENSTREETMAP
                        </small>
                    </div>

                    <a href="${escapeHTML(cinema.map)}"
                       target="_blank"
                       rel="noopener noreferrer">
                       VIEW LOCATION ↗
                    </a>

                    ${website ? `
                        <a href="${escapeHTML(website)}"
                           target="_blank"
                           rel="noopener noreferrer">
                           OFFICIAL WEBSITE ↗
                        </a>
                    ` : ""}

                </article>
            `;

        }).join("");
    }

    return {
        searchCinemas,
        render
    };

})();

window.LMSOpenData = LMSOpenData;
