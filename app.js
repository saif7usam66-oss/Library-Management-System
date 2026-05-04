// ---------- Utilities ----------
const LS_KEYS = {
  users: "lms_users",
  books: "lms_books",
  borrows: "lms_borrows",
  session: "lms_session"
};

const $ = (id) => document.getElementById(id);

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function nowISO() { return new Date().toISOString(); }
function addDays(dateISO, days) {
  const d = new Date(dateISO);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
function fmt(dateISO) {
  const d = new Date(dateISO);
  return d.toLocaleString();
}
function msg(el, text) {
  el.textContent = text;
}

// ---------- State ----------
let users = load(LS_KEYS.users, []);
let books = load(LS_KEYS.books, []);
let borrows = load(LS_KEYS.borrows, []); // {email,isbn,borrowedAt,dueAt}
let session = load(LS_KEYS.session, null); // {email, role, name}

// ---------- Seed Demo Data ----------
function seedDemoData() {
  users = [
    { name: "Demo Member", email: "member@demo.com", pass: "1234", role: "member" },
    { name: "Demo Librarian", email: "admin@demo.com", pass: "1234", role: "librarian" }
  ];
  books = [
    { title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884" },
    { title: "The Pragmatic Programmer", author: "Andrew Hunt", isbn: "9780201616224" },
    { title: "Design Patterns", author: "Erich Gamma", isbn: "9780201633610" },
    { title: "Introduction to Algorithms", author: "Cormen", isbn: "9780262033848" }
  ];
  borrows = [];
  persistAll();
  renderAll();
  msg($("authMsg"), "Demo data loaded. Login with member@demo.com / 1234 or admin@demo.com / 1234");
}

function persistAll() {
  save(LS_KEYS.users, users);
  save(LS_KEYS.books, books);
  save(LS_KEYS.borrows, borrows);
  save(LS_KEYS.session, session);
}

// ---------- Auth ----------
function register() {
  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const pass = $("regPass").value;
  const role = $("regRole").value;

  if (!name || !email || !pass) return msg($("authMsg"), "Please fill all registration fields.");

  if (users.some(u => u.email === email)) return msg($("authMsg"), "Email already registered.");

  users.push({ name, email, pass, role });
  persistAll();
  msg($("authMsg"), "Account created. You can login now.");
  $("regName").value = $("regEmail").value = $("regPass").value = "";
}

function login() {
  const email = $("loginEmail").value.trim().toLowerCase();
  const pass = $("loginPass").value;

  const u = users.find(x => x.email === email && x.pass === pass);
  if (!u) return msg($("authMsg"), "Invalid email or password.");

  session = { email: u.email, role: u.role, name: u.name };
  persistAll();
  msg($("authMsg"), "Login successful.");
  renderAll();
}

function logout() {
  session = null;
  persistAll();
  renderAll();
  msg($("authMsg"), "Logged out.");
}

// ---------- Books logic ----------
function isBorrowed(isbn) {
  return borrows.some(b => b.isbn === isbn);
}
function borrowerOf(isbn) {
  const b = borrows.find(x => x.isbn === isbn);
  return b?.email ?? null;
}

function borrowBook(isbn) {
  if (!session) return msg($("booksMsg"), "Please login first.");
  if (session.role !== "member") return msg($("booksMsg"), "Only members can borrow books.");
  if (isBorrowed(isbn)) return msg($("booksMsg"), "Book is already borrowed.");

  const borrowedAt = nowISO();
  const dueAt = addDays(borrowedAt, 14);
  borrows.push({ email: session.email, isbn, borrowedAt, dueAt });

  persistAll();
  renderAll();
  msg($("booksMsg"), "Book borrowed successfully. Due in 14 days.");
}

function returnBook(isbn) {
  if (!session) return;
  const idx = borrows.findIndex(b => b.isbn === isbn && b.email === session.email);
  if (idx === -1) return msg($("memberMsg"), "You can only return books you borrowed.");

  borrows.splice(idx, 1);
  persistAll();
  renderAll();
  msg($("memberMsg"), "Book returned successfully.");
}

// ---------- Admin (Librarian) ----------
function requireLibrarian() {
  return session && session.role === "librarian";
}
function addBook() {
  if (!requireLibrarian()) return msg($("adminMsg"), "Only librarian/admin can add books.");
  const title = $("addTitle").value.trim();
  const author = $("addAuthor").value.trim();
  const isbn = $("addIsbn").value.trim();

  if (!title || !author || !isbn) return msg($("adminMsg"), "Fill all fields.");
  if (books.some(b => b.isbn === isbn)) return msg($("adminMsg"), "ISBN already exists.");

  books.push({ title, author, isbn });
  persistAll();
  renderAll();
  msg($("adminMsg"), "Book added.");
  $("addTitle").value = $("addAuthor").value = $("addIsbn").value = "";
}

function updateBook() {
  if (!requireLibrarian()) return msg($("adminMsg"), "Only librarian/admin can update books.");
  const isbn = $("updIsbn").value.trim();
  const newTitle = $("updTitle").value.trim();
  const newAuthor = $("updAuthor").value.trim();

  const b = books.find(x => x.isbn === isbn);
  if (!b) return msg($("adminMsg"), "ISBN not found.");

  if (newTitle) b.title = newTitle;
  if (newAuthor) b.author = newAuthor;

  persistAll();
  renderAll();
  msg($("adminMsg"), "Book updated.");
  $("updIsbn").value = $("updTitle").value = $("updAuthor").value = "";
}

function deleteBook() {
  if (!requireLibrarian()) return msg($("adminMsg"), "Only librarian/admin can remove books.");
  const isbn = $("delIsbn").value.trim();
  const idx = books.findIndex(x => x.isbn === isbn);
  if (idx === -1) return msg($("adminMsg"), "ISBN not found.");

  if (isBorrowed(isbn)) return msg($("adminMsg"), "Cannot remove: book is currently borrowed.");

  books.splice(idx, 1);
  persistAll();
  renderAll();
  msg($("adminMsg"), "Book removed.");
  $("delIsbn").value = "";
}

// ---------- Rendering ----------
function renderHeader() {
  const roleChip = $("roleChip");
  const nameChip = $("nameChip");
  const logoutBtn = $("logoutBtn");

  if (!session) {
    roleChip.textContent = "Guest";
    nameChip.textContent = "Not signed in";
    logoutBtn.hidden = true;
  } else {
    roleChip.textContent = session.role === "librarian" ? "Librarian/Admin" : "Member";
    nameChip.textContent = session.name;
    logoutBtn.hidden = false;
  }
}

function renderVisibility() {
  $("authCard").hidden = false;
  $("booksCard").hidden = !session;
  $("memberCard").hidden = !(session && session.role === "member");
  $("adminCard").hidden = !(session && session.role === "librarian");
}

function renderBooksTable(filtered = null) {
  const tbody = $("booksTbody");
  tbody.innerHTML = "";

  const list = filtered ?? books;

  for (const b of list) {
    const tr = document.createElement("tr");

    const status = isBorrowed(b.isbn) ? "Borrowed" : "Available";
    const actionTd = document.createElement("td");

    if (session?.role === "member") {
      if (status === "Available") {
        const btn = document.createElement("button");
        btn.className = "btn primary";
        btn.textContent = "Borrow";
        btn.onclick = () => borrowBook(b.isbn);
        actionTd.appendChild(btn);
      } else {
        const who = borrowerOf(b.isbn);
        const s = document.createElement("span");
        s.className = "chip";
        s.textContent = who === session.email ? "Borrowed by you" : "Borrowed";
        actionTd.appendChild(s);
      }
    } else if (session?.role === "librarian") {
      const s = document.createElement("span");
      s.className = "chip";
      s.textContent = "Manage in Admin panel";
      actionTd.appendChild(s);
    } else {
      const s = document.createElement("span");
      s.className = "chip";
      s.textContent = "Login to borrow";
      actionTd.appendChild(s);
    }

    tr.innerHTML = `
      <td>${escapeHtml(b.title)}</td>
      <td>${escapeHtml(b.author)}</td>
      <td>${escapeHtml(b.isbn)}</td>
      <td><span class="chip">${status}</span></td>
    `;
    tr.appendChild(actionTd);
    tbody.appendChild(tr);
  }
}

function renderBorrowed() {
  const tbody = $("borrowedTbody");
  tbody.innerHTML = "";
  if (!session || session.role !== "member") return;

  const mine = borrows.filter(b => b.email === session.email);
  if (mine.length === 0) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="5" style="color:#9fb0d0">No borrowed books.</td>`;
    tbody.appendChild(tr);
    return;
  }

  for (const b of mine) {
    const book = books.find(x => x.isbn === b.isbn);
    const tr = document.createElement("tr");
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Return";
    btn.onclick = () => returnBook(b.isbn);

    tr.innerHTML = `
      <td>${escapeHtml(book?.title ?? "Unknown")}</td>
      <td>${escapeHtml(b.isbn)}</td>
      <td>${fmt(b.borrowedAt)}</td>
      <td>${fmt(b.dueAt)}</td>
    `;
    const td = document.createElement("td");
    td.appendChild(btn);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
}

function renderAll() {
  renderHeader();
  renderVisibility();
  renderBooksTable();
  renderBorrowed();
}

// Simple escape to avoid HTML injection in demo
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  }[m]));
}

// ---------- Search ----------
function searchBooks() {
  const q = $("searchInput").value.trim().toLowerCase();
  if (!q) return renderBooksTable();

  const filtered = books.filter(b =>
    b.title.toLowerCase().includes(q) ||
    b.author.toLowerCase().includes(q) ||
    b.isbn.toLowerCase().includes(q)
  );
  renderBooksTable(filtered);
  msg($("booksMsg"), `Found ${filtered.length} result(s).`);
}
function clearSearch() {
  $("searchInput").value = "";
  renderBooksTable();
  msg($("booksMsg"), "Search cleared.");
}

// ---------- Wire events ----------
$("registerBtn").onclick = register;
$("loginBtn").onclick = login;
$("logoutBtn").onclick = logout;
$("seedBtn").onclick = seedDemoData;

$("searchBtn").onclick = searchBooks;
$("clearSearchBtn").onclick = clearSearch;

$("addBookBtn").onclick = addBook;
$("updateBookBtn").onclick = updateBook;
$("deleteBookBtn").onclick = deleteBook;

// Init UI
renderAll();