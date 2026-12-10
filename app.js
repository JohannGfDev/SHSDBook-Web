
import { auth, db } from "./firebase.js";

import {
    signInAnonymously,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

let currentUser = null;
let currentRole = null;
let currentName = "";
let selectedDate = getToday();
let editingId = null;

const main = document.querySelector("main");

function getToday() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function renderLogin() {
    main.innerHTML = `
        <section class="panel">
            <h2>SHSD Book</h2>
            <p>Silakan masuk untuk menggunakan aplikasi.</p>

            <label>Kode Admin</label>
            <input id="adminCode" type="password"
                   inputmode="numeric" maxlength="6"
                   placeholder="Masukkan 6 digit kode">

            <button id="adminLogin">Login Admin</button>

            <hr>

            <button id="guestLogin" class="secondary">
                Masuk sebagai Guest / Waiter
            </button>

            <p id="loginMessage"></p>
        </section>
    `;

    document.getElementById("adminLogin").onclick = loginAdmin;
    document.getElementById("guestLogin").onclick = loginGuest;
}

async function loginAdmin() {
    const code = document.getElementById("adminCode").value.trim();
    const message = document.getElementById("loginMessage");

    if (!/^\d{6}$/.test(code)) {
        message.textContent = "Kode harus terdiri dari 6 angka.";
        return;
    }

    try {
        message.textContent = "Memeriksa kode...";

        const credential = await signInAnonymously(auth);
        const codeRef = doc(db, "codes", code);
        const codeSnap = await getDoc(codeRef);

        if (!codeSnap.exists() || codeSnap.data().role !== "admin") {
            await signOut(auth);
            message.textContent = "Kode admin tidak valid.";
            return;
        }

        const data = codeSnap.data();

        currentUser = credential.user;
        currentRole = "admin";
        currentName = data.name || "Admin";

        await setSession(code);

        renderApp();

    } catch (error) {
        console.error(error);
        message.textContent = "Login gagal: " + error.message;
    }
}

async function loginGuest() {
    try {
        const credential = await signInAnonymously(auth);

        currentUser = credential.user;
        currentRole = "guest";
        currentName = "Guest / Waiter";

        await deleteDoc(doc(db, "sessions", currentUser.uid))
            .catch(() => {});

        renderApp();

    } catch (error) {
        alert("Login gagal: " + error.message);
    }
}

async function setSession(code) {
    await import("https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js")
        .then(async module => {
            await module.setDoc(
                doc(db, "sessions", currentUser.uid),
                { code }
            );
        });
}

function renderApp() {
    main.innerHTML = `
        <section class="panel">
            <div class="topbar">
                <div>
                    <h2>SHSD Book</h2>
                    <small>${escapeHTML(currentName)} (${currentRole})</small>
                </div>
                <button id="logout" class="danger">Logout</button>
            </div>

            <hr>

            <h3>Daftar Booking</h3>

            <div class="date-navigation">
                <button id="previousDate">‹</button>
                <input type="date" id="bookingDate"
                       value="${selectedDate}">
                <button id="nextDate">›</button>
            </div>

            <button id="todayButton" class="secondary">
                Hari Ini
            </button>

            <div id="bookingList">Memuat booking...</div>

            ${currentRole === "admin" ? `
                <hr>
                <h3 id="formTitle">Tambah Booking</h3>

                <form id="bookingForm">
                    <label>Nama</label>
                    <input id="bookingName" required>

                    <label>Nomor WhatsApp</label>
                    <input id="bookingPhone" type="tel">

                    <label>Jumlah Orang</label>
                    <input id="bookingPeople" type="number"
                           min="1" value="2" required>

                    <label>Jam</label>
                    <input id="bookingTime" type="time"
                           value="18:00" required>

                    <label>Jenis Pesanan</label>
                    <select id="bookingType">
                        <option value="false">Dine In</option>
                        <option value="true">Take Away</option>
                    </select>

                    <div id="tableField">
                        <label>Nomor Meja</label>
                        <input id="bookingTable">
                    </div>

                    <label>Catatan / Menu</label>
                    <textarea id="bookingNote"
                        rows="4"
                        placeholder="Makanan:&#10;Minuman:"></textarea>

                    <button type="submit" id="saveBooking">
                        Simpan Booking
                    </button>

                    <button type="button" id="cancelEdit"
                            class="secondary" hidden>
                        Batal Edit
                    </button>
                </form>
            ` : ""}
        </section>
    `;

    document.getElementById("logout").onclick = logout;

    document.getElementById("bookingDate").onchange = event => {
        selectedDate = event.target.value;
        loadBookings();
    };

    document.getElementById("previousDate").onclick = () => changeDate(-1);
    document.getElementById("nextDate").onclick = () => changeDate(1);

    document.getElementById("todayButton").onclick = () => {
        selectedDate = getToday();
        document.getElementById("bookingDate").value = selectedDate;
        loadBookings();
    };

    if (currentRole === "admin") {
        document.getElementById("bookingType").onchange = toggleTableField;
        document.getElementById("bookingForm").onsubmit = saveBooking;
        document.getElementById("cancelEdit").onclick = resetForm;
        toggleTableField();
    }

    loadBookings();
}

function changeDate(amount) {
    const date = new Date(selectedDate + "T12:00:00");
    date.setDate(date.getDate() + amount);

    selectedDate = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");

    document.getElementById("bookingDate").value = selectedDate;
    loadBookings();
}

async function loadBookings() {
    const list = document.getElementById("bookingList");
    list.innerHTML = "Memuat booking...";

    try {
        const q = query(
            collection(db, "bookings"),
            where("date", "==", selectedDate),
            orderBy("time", "asc")
        );

        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            list.innerHTML = "<p>Belum ada booking pada tanggal ini.</p>";
            return;
        }

        list.innerHTML = "";

        snapshot.forEach(documentSnapshot => {
            const booking = documentSnapshot.data();
            const id = documentSnapshot.id;

            const item = document.createElement("article");
            item.className = "booking-card";

            item.innerHTML = `
                <h3>${escapeHTML(booking.time)} - ${escapeHTML(booking.name)}</h3>
                <p>Jumlah: ${escapeHTML(booking.people)} orang</p>
                <p>Telepon: ${escapeHTML(booking.phone || "-")}</p>
                <p>Jenis: ${booking.takeAway ? "Take Away" : "Dine In"}</p>
                ${booking.takeAway ? "" : `<p>Meja: ${escapeHTML(booking.table || "-")}</p>`}
                <p>Catatan: ${escapeHTML(booking.note || "-")}</p>

                <button class="whatsapp secondary">WhatsApp</button>

                ${currentRole === "admin" ? `
                    <button class="edit">Edit</button>
                    <button class="delete danger">Hapus</button>
                ` : ""}
            `;

            item.querySelector(".whatsapp").onclick = () => {
                const phone = String(booking.phone || "").replace(/\D/g, "");
                if (!phone) {
                    alert("Nomor WhatsApp belum tersedia.");
                    return;
                }

                const number = phone.startsWith("0")
                    ? "62" + phone.slice(1)
                    : phone;

                window.open(`https://wa.me/${number}`, "_blank");
            };

            if (currentRole === "admin") {
                item.querySelector(".edit").onclick = () =>
                    editBooking(id, booking);

                item.querySelector(".delete").onclick = () =>
                    removeBooking(id);
            }

            list.appendChild(item);
        });

    } catch (error) {
        console.error(error);
        list.innerHTML = "Gagal memuat booking: " + escapeHTML(error.message);
    }
}

function toggleTableField() {
    const takeAway = document.getElementById("bookingType").value === "true";
    document.getElementById("tableField").hidden = takeAway;
}

async function saveBooking(event) {
    event.preventDefault();

    const takeAway = document.getElementById("bookingType").value === "true";

    const data = {
        date: selectedDate,
        time: document.getElementById("bookingTime").value,
        name: document.getElementById("bookingName").value.trim(),
        people: Number(document.getElementById("bookingPeople").value),
        phone: document.getElementById("bookingPhone").value.trim(),
        takeAway,
        table: takeAway ? "" : document.getElementById("bookingTable").value.trim(),
        note: document.getElementById("bookingNote").value.trim(),
        editedBy: currentName,
        editedAt: serverTimestamp()
    };

    if (!data.name || !data.time || data.people < 1) {
        alert("Mohon lengkapi data booking.");
        return;
    }

    try {
        if (editingId) {
            await updateDoc(doc(db, "bookings", editingId), data);
            alert("Booking berhasil diperbarui.");
        } else {
            await addDoc(collection(db, "bookings"), data);
            alert("Booking berhasil ditambahkan.");
        }

        resetForm();
        loadBookings();

    } catch (error) {
        console.error(error);
        alert("Gagal menyimpan booking: " + error.message);
    }
}

function editBooking(id, booking) {
    editingId = id;

    document.getElementById("formTitle").textContent = "Edit Booking";
    document.getElementById("bookingName").value = booking.name || "";
    document.getElementById("bookingPhone").value = booking.phone || "";
    document.getElementById("bookingPeople").value = booking.people || 1;
    document.getElementById("bookingTime").value = booking.time || "18:00";
    document.getElementById("bookingType").value = String(!!booking.takeAway);
    document.getElementById("bookingTable").value = booking.table || "";
    document.getElementById("bookingNote").value = booking.note || "";

    toggleTableField();

    document.getElementById("saveBooking").textContent = "Simpan Perubahan";
    document.getElementById("cancelEdit").hidden = false;

    document.getElementById("formTitle").scrollIntoView({
        behavior: "smooth"
    });
}

async function removeBooking(id) {
    if (!confirm("Yakin ingin menghapus booking ini?")) return;

    try {
        await deleteDoc(doc(db, "bookings", id));
        alert("Booking berhasil dihapus.");
        loadBookings();
    } catch (error) {
        alert("Gagal menghapus: " + error.message);
    }
}

function resetForm() {
    editingId = null;

    document.getElementById("bookingForm").reset();
    document.getElementById("bookingPeople").value = 2;
    document.getElementById("bookingTime").value = "18:00";
    document.getElementById("formTitle").textContent = "Tambah Booking";
    document.getElementById("saveBooking").textContent = "Simpan Booking";
    document.getElementById("cancelEdit").hidden = true;

    toggleTableField();
}

async function logout() {
    try {
        if (currentRole === "admin" && currentUser) {
            await deleteDoc(doc(db, "sessions", currentUser.uid))
                .catch(() => {});
        }

        await signOut(auth);

        currentUser = null;
        currentRole = null;
        currentName = "";
        editingId = null;

        renderLogin();

    } catch (error) {
        alert("Gagal logout: " + error.message);
    }
}

renderLogin();
