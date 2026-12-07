
// =====================================================
// LOCK MY SHOW — CENTRAL APPLICATION ENGINE
// Designed & Developed by Sabarish P
// B.Tech Information Technology | 2026
// =====================================================

"use strict";

const LMS = (() => {

    const STORAGE = {
        bookings: "lmsBookings",
        latest: "lmsLatestBooking",
        accounts: "lmsAccounts",
        currentUser: "lmsCurrentUser",
        intro: "lms_intro_seen"
    };

    // -------------------------------------------------
    // STORAGE UTILITIES
    // -------------------------------------------------

    function read(key, fallback = null) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : JSON.parse(value);
        } catch (error) {
            console.error("Storage read error:", error);
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error("Storage write error:", error);
            notify("Unable to save data in this browser.", "error");
            return false;
        }
    }

    function remove(key) {
        localStorage.removeItem(key);
    }

    // -------------------------------------------------
    // BOOKING UTILITIES
    // -------------------------------------------------

    function getBookings() {
        const bookings = read(STORAGE.bookings, []);
        return Array.isArray(bookings) ? bookings : [];
    }

    function getBooking(id) {
        return getBookings().find(booking => booking.id === id) || null;
    }

    function getLatestBooking() {
        return read(STORAGE.latest, null);
    }

    function saveBooking(booking) {
        if (!booking || !booking.id) {
            return false;
        }

        const bookings = getBookings();

        const existing = bookings.findIndex(
            item => item.id === booking.id
        );

        if (existing >= 0) {
            bookings[existing] = booking;
        } else {
            bookings.push(booking);
        }

        if (!write(STORAGE.bookings, bookings)) {
            return false;
        }

        return write(STORAGE.latest, booking);
    }

    function cancelBooking(id) {
        const bookings = getBookings();

        const booking = bookings.find(item => item.id === id);

        if (!booking || booking.status === "Cancelled") {
            return false;
        }

        booking.status = "Cancelled";
        booking.cancelledAt = new Date().toISOString();

        if (!write(STORAGE.bookings, bookings)) {
            return false;
        }

        const latest = getLatestBooking();

        if (latest && latest.id === id) {
            latest.status = "Cancelled";
            write(STORAGE.latest, latest);
        }

        return true;
    }

    // -------------------------------------------------
    // ACCOUNT UTILITIES
    // -------------------------------------------------

    function getCurrentUser() {
        return read(STORAGE.currentUser, null);
    }

    function isLoggedIn() {
        const user = getCurrentUser();
        return Boolean(user && user.email);
    }

    function logout() {
        remove(STORAGE.currentUser);
        notify("You have signed out.", "success");
        setTimeout(() => {
            location.href = "index.html";
        }, 700);
    }

    // -------------------------------------------------
    // CURRENCY
    // -------------------------------------------------

    function currency(amount) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    // -------------------------------------------------
    // BOOKING ID GENERATOR
    // -------------------------------------------------

    function generateBookingId() {
        const random = Math.random()
            .toString(36)
            .substring(2, 7)
            .toUpperCase();

        return "LMS-" + Date.now() + "-" + random;
    }

    // -------------------------------------------------
    // SAFE TEXT
    // -------------------------------------------------

    function safeText(value) {
        return String(value ?? "");
    }

    // -------------------------------------------------
    // NOTIFICATION SYSTEM
    // -------------------------------------------------

    function notify(message, type = "success") {

        let container = document.getElementById("lms-toast-container");

        if (!container) {
            container = document.createElement("div");
            container.id = "lms-toast-container";

            Object.assign(container.style, {
                position: "fixed",
                bottom: "25px",
                right: "25px",
                zIndex: "99999",
                display: "grid",
                gap: "10px"
            });

            document.body.appendChild(container);
        }

        const toast = document.createElement("div");

        Object.assign(toast.style, {
            background: "#171717",
            border: "1px solid " +
                (type === "error" ? "#a34c4c" : "#b88b43"),
            color: "#f4d99b",
            padding: "15px 20px",
            fontSize: "12px",
            fontFamily: "DM Sans, sans-serif",
            boxShadow: "0 10px 35px #0008",
            maxWidth: "320px",
            animation: "lmsToastIn .3s ease"
        });

        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transition = "opacity .3s";

            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // -------------------------------------------------
    // MOVIE SEARCH
    // -------------------------------------------------

    function filterMovies(searchInput, genre = "all") {

        const cards = document.querySelectorAll(
            "[data-movie-card], .movie-card"
        );

        const query = safeText(searchInput).toLowerCase();

        cards.forEach(card => {

            const title = (
                card.dataset.title ||
                card.textContent ||
                ""
            ).toLowerCase();

            const cardGenre = (
                card.dataset.genre || "all"
            ).toLowerCase();

            const matchesTitle = title.includes(query);

            const matchesGenre =
                genre === "all" ||
                cardGenre === genre.toLowerCase();

            card.hidden = !(matchesTitle && matchesGenre);
        });
    }

    // -------------------------------------------------
    // MOBILE NAVIGATION
    // -------------------------------------------------

    function initMobileMenu() {

        const nav = document.querySelector("header nav");

        if (!nav || document.getElementById("lms-menu-toggle")) {
            return;
        }

        const button = document.createElement("button");

        button.id = "lms-menu-toggle";
        button.type = "button";
        button.textContent = "☰";
        button.setAttribute("aria-label", "Toggle navigation");

        Object.assign(button.style, {
            background: "transparent",
            border: "1px solid #8b713e",
            color: "#f4d99b",
            padding: "8px 12px",
            fontSize: "18px",
            display: "none"
        });

        nav.parentElement.insertBefore(button, nav);

        const media = window.matchMedia("(max-width: 700px)");

        function updateMenu() {
            button.style.display = media.matches ? "block" : "none";
            nav.style.display = media.matches ? "none" : "flex";
        }

        button.addEventListener("click", () => {
            const open = nav.style.display !== "none";

            nav.style.display = open ? "none" : "flex";
            button.textContent = open ? "☰" : "✕";
        });

        media.addEventListener("change", updateMenu);
        updateMenu();
    }

    // -------------------------------------------------
    // CURRENT USER DISPLAY
    // -------------------------------------------------

    function updateAccountDisplay() {

        const user = getCurrentUser();

        document.querySelectorAll("[data-lms-user]").forEach(element => {
            element.textContent = user ? user.name : "Guest";
        });

        document.querySelectorAll("[data-lms-logout]").forEach(element => {
            element.hidden = !user;
            element.addEventListener("click", logout);
        });
    }

    // -------------------------------------------------
    // BOOKING COUNT
    // -------------------------------------------------

    function updateBookingCount() {

        const count = getBookings().filter(
            booking => booking.status !== "Cancelled"
        ).length;

        document.querySelectorAll("[data-booking-count]").forEach(el => {
            el.textContent = count;
        });
    }

    // -------------------------------------------------
    // INITIALIZATION
    // -------------------------------------------------

    function init() {

        initMobileMenu();
        updateAccountDisplay();
        updateBookingCount();

        console.log(
            "%cLOCK MY SHOW",
            "color:#d7b36a;font-size:22px;font-weight:bold"
        );

        console.log(
            "%cYour Gateway to the Big Screen.",
            "color:#999;font-size:12px"
        );
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    return {
        STORAGE,
        read,
        write,
        remove,
        getBookings,
        getBooking,
        getLatestBooking,
        saveBooking,
        cancelBooking,
        getCurrentUser,
        isLoggedIn,
        logout,
        currency,
        generateBookingId,
        safeText,
        notify,
        filterMovies,
        init
    };

})();

// Convenient global access for individual pages.
window.LMS = LMS;

// Toast animation.
const toastStyle = document.createElement("style");
toastStyle.textContent = `
@keyframes lmsToastIn {
    from {
        opacity: 0;
        transform: translateY(12px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}
`;
document.head.appendChild(toastStyle);
