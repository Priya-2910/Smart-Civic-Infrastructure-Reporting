const sessions = {};

function startSession(user) {
    sessions[user] = {
        active: true,
        language: null,
        awaitingLocation: false
    };
}

function setLanguage(user, lang) {
    if (sessions[user]) sessions[user].language = lang;
}

function getSession(user) {
    return sessions[user];
}

module.exports = { startSession, setLanguage, getSession };