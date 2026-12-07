
/* LOCK MY SHOW — Open Data Cinema Discovery
   Free OpenStreetMap / Overpass API integration
*/

const LMSOpenData = (() => {
    const OVERPASS_URLS = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter"
    ];

    const cache = new Map();

    async function request(query) {
        let lastError;

        for (const endpoint of OVERPASS_URLS) {
            try {
                const response = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: "data=" + encodeURIComponent(query)
                });

                if (!response.ok) {
                    throw new Error("OpenStreetMap service unavailable");
                }

                return await response.json();
            } catch (error) {
                lastError = error;
            }
        }

        throw lastError || new Error("Unable to fetch cinema data");
    }

    function normalizeCinema(item) {
        const tags = item.tags || {};

        const name = tags.name ||
            tags.brand ||
            tags.operator ||
            "Unnamed Cinema";

        const address = [
            tags["addr:housenumber"],
            tags["addr:street"],
            tags["addr:suburb"],
            tags["addr:city"],
            tags["addr:state"]
        ].filter(Boolean).join(", ");

        return {
            id: item.id,
            name,
            address: address || "Address not available",
            city: tags["addr:city"] || "",
            operator: tags.operator || "Independent",
            website: tags.website || tags["contact:website"] || "",
            phone: tags.phone || tags["contact:phone"] || "",
            latitude: item.lat ?? item.center?.lat,
            longitude: item.lon ?? item.center?.lon,
            source: "OpenStreetMap",
            map: `https://www.openstreetmap.org/${item.type}/${item.id}`
        };
    }

    async function searchCinemas(city) {
        if (!city || !city.trim()) {
            throw new Error("Please enter a city name.");
        }

        const key = city.trim().toLowerCase();

        if (cache.has(key)) {
            return cache.get(key);
        }

        const query = `
[out:json][timeout:35];
area["name"~"${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}",i]
["boundary"="administrative"]->.searchArea;
(
  node["amenity"="cinema"](area.searchArea);
  way["amenity"="cinema"](area.searchArea);
  relation["amenity"="cinema"](area.searchArea);
);
out center tags;
`;

        const data = await request(query);

        const cinemas = (data.elements || [])
            .map(normalizeCinema)
            .filter(cinema => cinema.latitude && cinema.longitude)
            .sort((a, b) => a.name.localeCompare(b.name));

        cache.set(key, cinemas);

        return cinemas;
    }

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function render(cinemas, container) {
        if (!container) return;

        if (!cinemas.length) {
            container.innerHTML = `
                <div class="lms-empty">
                    <h3>No cinemas found</h3>
                    <p>Try another nearby city.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = cinemas.map(cinema => `
            <article class="lms-cinema-card">
                <div class="lms-cinema-icon">🎬</div>
                <div class="lms-cinema-info">
                    <h3>${escapeHTML(cinema.name)}</h3>
                    <p>${escapeHTML(cinema.address)}</p>
                    <small>Data: OpenStreetMap</small>
                </div>
                <a href="${escapeHTML(cinema.map)}"
                   target="_blank"
                   rel="noopener noreferrer">
                   View Map ↗
                </a>
                ${cinema.website ? `
                    <a href="${escapeHTML(cinema.website)}"
                       target="_blank"
                       rel="noopener noreferrer">
                       Website ↗
                    </a>` : ""}
            </article>
        `).join("");
    }

    return {
        searchCinemas,
        render
    };
})();

window.LMSOpenData = LMSOpenData;
