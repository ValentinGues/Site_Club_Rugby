/**
 * @fileoverview Utilitaires de requêtes HTTP sécurisées (détection des erreurs serveur/HTML et parsing JSON).
 */

/**
 * Extrait un message d'erreur lisible depuis une réponse HTTP (JSON, HTML ou texte brut).
 * @param {Response} res
 * @param {string} text
 * @param {unknown} data
 * @returns {string}
 */
function extractServerErrorMessage(res, text, data) {
    const statusLabel = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`;

    if (data && typeof data === 'object') {
        const apiMessage = data.error || data.message;
        if (apiMessage) {
            return res.ok ? String(apiMessage) : `${apiMessage} (${statusLabel})`;
        }
    }

    const trimmed = (text || '').trim();
    if (trimmed.startsWith('<')) {
        const titleMatch = trimmed.match(/<title[^>]*>([^<]+)<\/title>/i);
        const title = titleMatch ? titleMatch[1].trim() : '';
        return title
            ? `Réponse HTML du serveur (${statusLabel} : ${title})`
            : `Réponse HTML inattendue du serveur (${statusLabel})`;
    }

    if (trimmed) {
        const snippet = trimmed.length > 160 ? `${trimmed.slice(0, 160)}…` : trimmed;
        return `${statusLabel} : ${snippet}`;
    }

    return res.ok
        ? `Réponse JSON vide ou invalide du serveur (${statusLabel})`
        : `Erreur serveur (${statusLabel})`;
}

/**
 * Lit et parse une réponse fetch en JSON de manière sûre, sans lever SyntaxError sur du HTML.
 * @param {Response} res
 * @returns {Promise<any>}
 */
async function parseJsonResponse(res) {
    const text = await res.text();
    let data = null;

    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = null;
        }
    }

    if (!res.ok || data === null) {
        throw new Error(extractServerErrorMessage(res, text, data));
    }

    return data;
}

/**
 * Exécute un fetch et retourne le JSON parsé en remontant les vraies erreurs réseau, HTTP ou HTML.
 * @param {string} url
 * @param {RequestInit} [options]
 * @returns {Promise<any>}
 */
async function fetchJson(url, options) {
    let res;
    try {
        res = await fetch(url, options);
    } catch (networkErr) {
        const detail = networkErr && networkErr.message ? ` (${networkErr.message})` : '';
        throw new Error(`Erreur réseau : impossible de joindre le serveur${detail}`);
    }
    return parseJsonResponse(res);
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { extractServerErrorMessage, parseJsonResponse, fetchJson };
}
