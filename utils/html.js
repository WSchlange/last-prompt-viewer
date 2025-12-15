/**
 * HTML utility functions
 */

/**
 * Escape HTML special characters
 * @param {*} str - String to escape
 * @returns {string} Escaped HTML string
 */
export function escapeHtml(str) {
    if (typeof str !== "string") {
        str = String(str);
    }
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
