
// Get HTML Elements
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const message = document.getElementById("message");

const USERS_KEY = "smartBudgetUsers";
const SESSION_KEY = "smartBudgetSession";

// Show Message
function showMessage(text, success = false) {
    message.textContent = text;
    message.style.color = success ? "#15803d" : "#dc2626";
}

// Switch to Login
function showLogin() {
    loginForm.classList.remove("hidden");
    signupForm.classList.add("hidden");

    loginTab.classList.add("active");
    signupTab.classList.remove("active");

    showMessage("");
}

// Switch to Signup
function showSignup() {
    signupForm.classList.remove("hidden");
    loginForm.classList.add("hidden");

    signupTab.classList.add("active");
    loginTab.classList.remove("active");

    showMessage("");
}

loginTab.addEventListener("click", showLogin);
signupTab.addEventListener("click", showSignup);

document.getElementById("showSignup")
    .addEventListener("click", (e) => {
        e.preventDefault();
        showSignup();
    });

document.getElementById("showLogin")
    .addEventListener("click", (e) => {
        e.preventDefault();
        showLogin();
    });

// Get Users
function getUsers() {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
}

// Generate Salt
function generateSalt() {
    const salt = crypto.getRandomValues(new Uint8Array(16));

    return Array.from(salt)
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Hash Password
async function hashPassword(password, salt) {
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const bits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: encoder.encode(salt),
            iterations: 310000,
            hash: "SHA-256"
        },
        key,
        256
    );

    return Array.from(new Uint8Array(bits))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

// Signup
signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    try {
        const name = document.getElementById("signupName")
            .value.trim();

        const email = document.getElementById("signupEmail")
            .value.trim().toLowerCase();

        const password = document.getElementById("signupPassword")
            .value;

        const confirmPassword = document.getElementById("confirmPassword")
            .value;

        if (password.length < 8) {
            showMessage("Password must be at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Passwords do not match!");
            return;
        }

        const users = getUsers();

        const existingUser = users.find(
            user => user.email === email
        );

        if (existingUser) {
            showMessage("Email already registered. Please login.");
            return;
        }

        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);

        users.push({
            id: crypto.randomUUID(),
            name: name,
            email: email,
            salt: salt,
            passwordHash: passwordHash
        });

        localStorage.setItem(
            USERS_KEY,
            JSON.stringify(users)
        );

        signupForm.reset();

        showLogin();
        showMessage("Account created successfully! Please login.", true);

    } catch (error) {
        showMessage("Signup failed. Please use localhost or HTTPS.");
    }
});

// Login
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    try {
        const email = document.getElementById("loginEmail")
            .value.trim().toLowerCase();

        const password = document.getElementById("loginPassword")
            .value;

        const users = getUsers();

        const user = users.find(
            item => item.email === email
        );

        if (!user) {
            showMessage("Account not found. Please sign up.");
            return;
        }

        const passwordHash = await hashPassword(
            password,
            user.salt
        );

        if (passwordHash !== user.passwordHash) {
            showMessage("Incorrect password!");
            return;
        }

        // Save Current Login Session
        sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({
                id: user.id,
                name: user.name,
                email: user.email
            })
        );

        // Open Dashboard
        window.location.href = "index.html";

    } catch (error) {
        showMessage("Login failed. Please try again.");
    }
});

// Already Logged In
if (sessionStorage.getItem(SESSION_KEY)) {
    window.location.replace("index.html");
}
// Save logged-in user's details
// Already Logged In


// Logout Function
function logoutUser() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.replace("auth.html");
}