/* =========================================================
   VIDYALAYA — SCHOOL MANAGEMENT SYSTEM
   Vanilla JavaScript only. No frameworks, no external libs.
   Data is persisted in the browser's Local Storage.
   ========================================================= */

/* ---------------------------------------------------------
   1. GLOBAL STATE
   --------------------------------------------------------- */

// The single source of truth: an array of student objects.
// Each student is a plain JS object — see addOrUpdateStudent() for its shape.
let students = [];

// Tracks which student is currently open for delete/payment/idcard actions.
let activeStudentId = null;

// Local Storage key — kept in one place so it's easy to change.
const STORAGE_KEY = "vidyalaya_students";


/* ---------------------------------------------------------
   2. LOCAL STORAGE HELPERS
   --------------------------------------------------------- */

// Read students array from Local Storage (or return an empty array).
function loadStudents() {
  const raw = localStorage.getItem(STORAGE_KEY);
  try {
    students = raw ? JSON.parse(raw) : [];
  } catch (e) {
    // If stored data is ever corrupted, fail safely with an empty list.
    students = [];
  }
}

// Save the current students array back into Local Storage.
function saveStudents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
}


/* ---------------------------------------------------------
   3. UTILITY FUNCTIONS
   --------------------------------------------------------- */

// Generate a reasonably unique ID using the current timestamp + random digits.
function generateId() {
  return "stu_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
}

// Returns the initials of a name (used as a fallback "photo" in tables).
function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0][0].toUpperCase();
}

// Formats a number as Indian Rupee currency for display.
function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return "₹" + num.toLocaleString("en-IN");
}

// Calculates the fee status ("Paid" / "Partial" / "Pending") from a fee object.
function getFeeStatus(fee) {
  if (!fee) return "Pending";
  const remaining = fee.totalFee - fee.amountPaid;
  if (remaining <= 0) return "Paid";
  if (fee.amountPaid > 0) return "Partial";
  return "Pending";
}

// Shows a temporary toast notification (success / error / info).
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast " + type;
  toast.textContent = message;
  container.appendChild(toast);

  // Automatically remove the toast after a few seconds.
  setTimeout(() => {
    toast.classList.add("fade-out");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Simple email format check using a regular expression.
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Simple 10-digit mobile number check.
function isValidMobile(mobile) {
  return /^[0-9]{10}$/.test(mobile);
}

// Simple 12-digit Aadhaar number check (only validated if a value is given).
function isValidAadhaar(aadhaar) {
  return /^[0-9]{12}$/.test(aadhaar);
}


/* ---------------------------------------------------------
   4. NAVIGATION (Sidebar page switching)
   --------------------------------------------------------- */

function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  navItems.forEach((item) => {
    item.addEventListener("click", () => {
      navItems.forEach((n) => n.classList.remove("active"));
      item.classList.add("active");
      showPage(item.dataset.page);

      // Auto-close sidebar on mobile after choosing a page.
      document.getElementById("sidebar").classList.remove("open");
    });
  });

  // Hamburger menu toggles the sidebar on small screens.
  document.getElementById("sidebarBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });
}

// Shows the requested page section and hides the rest.
function showPage(pageKey) {
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  document.getElementById("page-" + pageKey).classList.add("active");

  const titles = {
    dashboard: "Dashboard",
    students: "All Students",
    addStudent: "Add / Edit Student",
    fees: "Fee Management",
    reports: "Reports & Charts",
  };
  document.getElementById("pageTitle").textContent = titles[pageKey] || "Vidyalaya";

  // Refresh relevant data whenever a page is opened.
  if (pageKey === "dashboard") renderDashboard();
  if (pageKey === "students") renderStudentsTable();
  if (pageKey === "fees") renderFeeTable();
  if (pageKey === "reports") renderCharts();
}

// Used by the "+ Add New Student" button on the Students page.
function goToAddStudentPage(editId = null) {
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  document.querySelector('.nav-item[data-page="addStudent"]').classList.add("active");
  showPage("addStudent");
  if (!editId) resetStudentForm();
}


/* ---------------------------------------------------------
   5. DASHBOARD RENDERING
   --------------------------------------------------------- */

function renderDashboard() {
  const totalStudents = students.length;
  let totalCollected = 0;
  let totalPending = 0;
  const classSet = new Set();

  students.forEach((s) => {
    totalCollected += Number(s.fee.amountPaid) || 0;
    totalPending += Math.max(0, Number(s.fee.totalFee) - Number(s.fee.amountPaid));
    classSet.add(s.academic.currentClass);
  });

  document.getElementById("statTotalStudents").textContent = totalStudents;
  document.getElementById("statFeeCollected").textContent = formatCurrency(totalCollected);
  document.getElementById("statFeePending").textContent = formatCurrency(totalPending);
  document.getElementById("statClasses").textContent = classSet.size;

  // Recently added students (last 5, most recent first).
  const recent = [...students].reverse().slice(0, 5);
  const tbody = document.getElementById("recentStudentsBody");
  tbody.innerHTML = "";

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--ink-soft);">No students added yet.</td></tr>`;
  } else {
    recent.forEach((s) => {
      tbody.innerHTML += `
        <tr>
          <td>${photoCellHtml(s)}</td>
          <td>${s.name}</td>
          <td>${s.academic.currentClass} - ${s.academic.section}</td>
          <td>${s.rollNo}</td>
          <td><span class="badge ${s.academic.status.toLowerCase()}">${s.academic.status}</span></td>
        </tr>`;
    });
  }

  // Clear the quick-search box each time the dashboard is shown.
  document.getElementById("dashboardSearch").value = "";
  document.getElementById("dashboardSearchResults").innerHTML = "";
}

// Returns an <img> or initials-avatar HTML snippet for table rows.
function photoCellHtml(student) {
  if (student.photo) {
    return `<img src="${student.photo}" class="table-photo" alt="${student.name}" />`;
  }
  return `<div class="table-photo-placeholder">${getInitials(student.name)}</div>`;
}


/* ---------------------------------------------------------
   6. DASHBOARD QUICK SEARCH
   --------------------------------------------------------- */

function initDashboardSearch() {
  document.getElementById("dashboardSearch").addEventListener("input", (e) => {
    const query = e.target.value.trim().toLowerCase();
    const resultsBox = document.getElementById("dashboardSearchResults");
    resultsBox.innerHTML = "";

    if (!query) return;

    const matches = students.filter((s) =>
      s.name.toLowerCase().includes(query) || s.rollNo.toLowerCase().includes(query)
    ).slice(0, 6);

    if (matches.length === 0) {
      resultsBox.innerHTML = `<p style="color:var(--ink-soft); font-size:0.85rem;">No matches found.</p>`;
      return;
    }

    matches.forEach((s) => {
      const div = document.createElement("div");
      div.className = "quick-result-item";
      div.innerHTML = `<span>${s.name} (Roll ${s.rollNo})</span><span>View</span>`;
      div.addEventListener("click", () => openProfile(s.id));
      resultsBox.appendChild(div);
    });
  });
}


/* ---------------------------------------------------------
   7. STUDENTS TABLE (List / Search / Filter)
   --------------------------------------------------------- */

// Populates the Class / Section filter dropdowns based on current data.
function populateFilterOptions() {
  const classSelect = document.getElementById("filterClass");
  const sectionSelect = document.getElementById("filterSection");

  const classes = [...new Set(students.map((s) => s.academic.currentClass))].sort();
  const sections = [...new Set(students.map((s) => s.academic.section))].sort();

  classSelect.innerHTML = '<option value="">All Classes</option>' +
    classes.map((c) => `<option value="${c}">${c}</option>`).join("");
  sectionSelect.innerHTML = '<option value="">All Sections</option>' +
    sections.map((s) => `<option value="${s}">${s}</option>`).join("");
}

// Filters the master students array based on search text + dropdown filters.
function getFilteredStudents() {
  const query = document.getElementById("studentSearchInput").value.trim().toLowerCase();
  const classFilter = document.getElementById("filterClass").value;
  const sectionFilter = document.getElementById("filterSection").value;
  const feeStatusFilter = document.getElementById("filterFeeStatus").value;

  return students.filter((s) => {
    const matchesQuery = !query ||
      s.name.toLowerCase().includes(query) ||
      s.rollNo.toLowerCase().includes(query) ||
      s.enrollmentNo.toLowerCase().includes(query) ||
      s.academic.currentClass.toLowerCase().includes(query) ||
      s.father.name.toLowerCase().includes(query);

    const matchesClass = !classFilter || s.academic.currentClass === classFilter;
    const matchesSection = !sectionFilter || s.academic.section === sectionFilter;
    const matchesFeeStatus = !feeStatusFilter || getFeeStatus(s.fee) === feeStatusFilter;

    return matchesQuery && matchesClass && matchesSection && matchesFeeStatus;
  });
}

function renderStudentsTable() {
  populateFilterOptions();
  const list = getFilteredStudents();
  const tbody = document.getElementById("studentsTableBody");
  const emptyMsg = document.getElementById("studentsEmptyMsg");
  tbody.innerHTML = "";

  emptyMsg.style.display = list.length === 0 ? "block" : "none";

  list.forEach((s) => {
    const status = getFeeStatus(s.fee);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${photoCellHtml(s)}</td>
      <td>${s.name}</td>
      <td>${s.rollNo}</td>
      <td>${s.academic.currentClass}</td>
      <td>${s.academic.section}</td>
      <td>${s.father.name}</td>
      <td>${s.mobile}</td>
      <td><span class="badge ${status.toLowerCase()}">${status}</span></td>
      <td>
        <div class="row-actions">
          <button class="icon-btn" title="View Profile" data-action="view" data-id="${s.id}">&#128065;</button>
          <button class="icon-btn" title="Edit" data-action="edit" data-id="${s.id}">&#9998;</button>
          <button class="icon-btn danger" title="Delete" data-action="delete" data-id="${s.id}">&#128465;</button>
          <button class="icon-btn" title="ID Card" data-action="idcard" data-id="${s.id}">&#127915;</button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });

  // Attach click handlers for all action buttons in the table (event delegation is set up once in initTableActions).
}

// Uses event delegation so we only bind listeners once, no matter how the table re-renders.
function initTableActions() {
  document.getElementById("studentsTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;

    if (action === "view") openProfile(id);
    if (action === "edit") editStudent(id);
    if (action === "delete") askDeleteConfirmation(id);
    if (action === "idcard") openIdCard(id);
  });

  // Search box + filters re-render the table on every change.
  document.getElementById("studentSearchInput").addEventListener("input", renderStudentsTable);
  document.getElementById("filterClass").addEventListener("change", renderStudentsTable);
  document.getElementById("filterSection").addEventListener("change", renderStudentsTable);
  document.getElementById("filterFeeStatus").addEventListener("change", renderStudentsTable);

  document.getElementById("btnClearFilters").addEventListener("click", () => {
    document.getElementById("studentSearchInput").value = "";
    document.getElementById("filterClass").value = "";
    document.getElementById("filterSection").value = "";
    document.getElementById("filterFeeStatus").value = "";
    renderStudentsTable();
  });

  document.getElementById("btnGoToAdd").addEventListener("click", () => goToAddStudentPage());
}


/* ---------------------------------------------------------
   8. GLOBAL TOP-BAR SEARCH
   --------------------------------------------------------- */

function initGlobalSearch() {
  document.getElementById("globalSearch").addEventListener("keyup", (e) => {
    if (e.key === "Enter") {
      const query = e.target.value.trim();
      // Jump to Students page and apply the search there.
      document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
      document.querySelector('.nav-item[data-page="students"]').classList.add("active");
      showPage("students");
      document.getElementById("studentSearchInput").value = query;
      renderStudentsTable();
    }
  });
}


/* ---------------------------------------------------------
   9. STUDENT FORM (Add / Edit) — Validation + Save
   --------------------------------------------------------- */

// Clears every field in the form and resets it to "Add" mode.
function resetStudentForm() {
  document.getElementById("studentForm").reset();
  document.getElementById("studentId").value = "";
  document.getElementById("photoImg").style.display = "none";
  document.getElementById("photoPlaceholder").style.display = "block";
  document.getElementById("submitBtn").textContent = "Save Student";
  clearAllFieldErrors();
  document.getElementById("remainingFeeDisplay").value = "0";
}

function clearAllFieldErrors() {
  document.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
}

// Handles the optional photo upload and converts it to a Base64 string
// so it can be stored directly inside the student object in Local Storage.
function initPhotoUpload() {
  document.getElementById("studentPhoto").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById("photoImg").src = reader.result;
      document.getElementById("photoImg").style.display = "block";
      document.getElementById("photoPlaceholder").style.display = "none";
    };
    reader.readAsDataURL(file);
  });
}

// Recalculates "Remaining Fee" live as Total Fee / Amount Paid change.
function initFeeAutoCalculate() {
  const totalFeeInput = document.getElementById("totalFee");
  const amountPaidInput = document.getElementById("amountPaid");

  function recalc() {
    const total = Number(totalFeeInput.value) || 0;
    const paid = Number(amountPaidInput.value) || 0;
    const remaining = Math.max(0, total - paid);
    document.getElementById("remainingFeeDisplay").value = remaining;
  }
  totalFeeInput.addEventListener("input", recalc);
  amountPaidInput.addEventListener("input", recalc);
}

// Runs all field-level validation. Returns true if the form is valid.
function validateStudentForm() {
  clearAllFieldErrors();
  let isValid = true;

  function setError(fieldId, message) {
    document.getElementById("err-" + fieldId).textContent = message;
    isValid = false;
  }

  const editingId = document.getElementById("studentId").value;

  // Required text fields (id -> friendly label)
  const requiredFields = {
    studentName: "Student name is required.",
    rollNo: "Roll number is required.",
    enrollmentNo: "Enrollment number is required.",
    admissionNo: "Admission number is required.",
    studentClass: "Class is required.",
    studentSection: "Section is required.",
    dob: "Date of birth is required.",
    gender: "Gender is required.",
    mobile: "Mobile number is required.",
    email: "Email is required.",
    bloodGroup: "Blood group is required.",
    fatherName: "Father's name is required.",
    fatherMobile: "Father's mobile number is required.",
    fatherOccupation: "Father's occupation is required.",
    motherName: "Mother's name is required.",
    motherMobile: "Mother's mobile number is required.",
    motherOccupation: "Mother's occupation is required.",
    houseNo: "House number is required.",
    village: "Village/City is required.",
    postOffice: "Post office is required.",
    policeStation: "Police station is required.",
    district: "District is required.",
    state: "State is required.",
    pinCode: "PIN code is required.",
    fullAddress: "Full address is required.",
    currentClass: "Current class is required.",
    academicSection: "Section is required.",
    session: "Session is required.",
    admissionDate: "Admission date is required.",
    totalFee: "Total fee is required.",
    amountPaid: "Amount paid is required.",
  };

  Object.keys(requiredFields).forEach((id) => {
    const el = document.getElementById(id);
    if (!el.value || !el.value.toString().trim()) {
      setError(id, requiredFields[id]);
    }
  });

  // Format validations
  const mobile = document.getElementById("mobile").value.trim();
  if (mobile && !isValidMobile(mobile)) setError("mobile", "Enter a valid 10-digit mobile number.");

  const fatherMobile = document.getElementById("fatherMobile").value.trim();
  if (fatherMobile && !isValidMobile(fatherMobile)) setError("fatherMobile", "Enter a valid 10-digit mobile number.");

  const motherMobile = document.getElementById("motherMobile").value.trim();
  if (motherMobile && !isValidMobile(motherMobile)) setError("motherMobile", "Enter a valid 10-digit mobile number.");

  const email = document.getElementById("email").value.trim();
  if (email && !isValidEmail(email)) setError("email", "Enter a valid email address.");

  const aadhaar = document.getElementById("aadhaar").value.trim();
  if (aadhaar && !isValidAadhaar(aadhaar)) setError("aadhaar", "Aadhaar number must be exactly 12 digits.");

  const totalFee = document.getElementById("totalFee").value;
  if (totalFee && (isNaN(totalFee) || Number(totalFee) < 0)) setError("totalFee", "Total fee must be a valid number.");

  const amountPaid = document.getElementById("amountPaid").value;
  if (amountPaid && (isNaN(amountPaid) || Number(amountPaid) < 0)) setError("amountPaid", "Amount paid must be a valid number.");

  if (totalFee && amountPaid && Number(amountPaid) > Number(totalFee)) {
    setError("amountPaid", "Amount paid cannot exceed total fee.");
  }

  // Duplicate Roll Number / Enrollment Number check (ignore the record being edited).
  const rollNo = document.getElementById("rollNo").value.trim();
  const enrollmentNo = document.getElementById("enrollmentNo").value.trim();

  const duplicateRoll = students.some((s) => s.rollNo === rollNo && s.id !== editingId);
  if (duplicateRoll) setError("rollNo", "This roll number is already in use.");

  const duplicateEnrollment = students.some((s) => s.enrollmentNo === enrollmentNo && s.id !== editingId);
  if (duplicateEnrollment) setError("enrollmentNo", "This enrollment number is already in use.");

  return isValid;
}

// Reads every field from the form and builds/saves the student object.
function initStudentFormSubmit() {
  document.getElementById("studentForm").addEventListener("submit", (e) => {
    e.preventDefault();

    if (!validateStudentForm()) {
      showToast("Please fix the highlighted errors before saving.", "error");
      return;
    }

    const editingId = document.getElementById("studentId").value;
    const totalFee = Number(document.getElementById("totalFee").value);
    const amountPaid = Number(document.getElementById("amountPaid").value);

    const studentData = {
      id: editingId || generateId(),
      photo: document.getElementById("photoImg").style.display !== "none" ? document.getElementById("photoImg").src : "",
      name: document.getElementById("studentName").value.trim(),
      rollNo: document.getElementById("rollNo").value.trim(),
      enrollmentNo: document.getElementById("enrollmentNo").value.trim(),
      admissionNo: document.getElementById("admissionNo").value.trim(),
      dob: document.getElementById("dob").value,
      gender: document.getElementById("gender").value,
      mobile: document.getElementById("mobile").value.trim(),
      email: document.getElementById("email").value.trim(),
      bloodGroup: document.getElementById("bloodGroup").value,
      aadhaar: document.getElementById("aadhaar").value.trim(),

      father: {
        name: document.getElementById("fatherName").value.trim(),
        mobile: document.getElementById("fatherMobile").value.trim(),
        occupation: document.getElementById("fatherOccupation").value.trim(),
      },
      mother: {
        name: document.getElementById("motherName").value.trim(),
        mobile: document.getElementById("motherMobile").value.trim(),
        occupation: document.getElementById("motherOccupation").value.trim(),
      },
      guardianName: document.getElementById("guardianName").value.trim(),

      address: {
        houseNo: document.getElementById("houseNo").value.trim(),
        village: document.getElementById("village").value.trim(),
        postOffice: document.getElementById("postOffice").value.trim(),
        policeStation: document.getElementById("policeStation").value.trim(),
        district: document.getElementById("district").value.trim(),
        state: document.getElementById("state").value.trim(),
        pinCode: document.getElementById("pinCode").value.trim(),
        fullAddress: document.getElementById("fullAddress").value.trim(),
      },

      academic: {
        currentClass: document.getElementById("currentClass").value.trim(),
        section: document.getElementById("academicSection").value.trim(),
        session: document.getElementById("session").value.trim(),
        admissionDate: document.getElementById("admissionDate").value,
        previousSchool: document.getElementById("previousSchool").value.trim(),
        status: document.getElementById("studentStatus").value,
      },

      fee: editingId
        ? { ...findStudentById(editingId).fee, totalFee, amountPaid } // keep existing payment history when editing
        : {
            totalFee,
            amountPaid,
            payments: amountPaid > 0
              ? [{
                  amount: amountPaid,
                  date: document.getElementById("paymentDate").value || new Date().toISOString().slice(0, 10),
                  mode: document.getElementById("paymentMode").value,
                }]
              : [],
          },
    };

    // Also keep the top-level "class/section" fields in sync with academic details for search convenience.
    studentData.classSection = studentData.academic.currentClass + " " + studentData.academic.section;

    if (editingId) {
      const index = students.findIndex((s) => s.id === editingId);
      students[index] = studentData;
      showToast("Student details updated successfully.", "success");
    } else {
      students.push(studentData);
      showToast("New student added successfully.", "success");
    }

    saveStudents();
    resetStudentForm();
    goToStudentsPageAfterSave();
  });

  document.getElementById("cancelFormBtn").addEventListener("click", () => {
    resetStudentForm();
    goToStudentsPageAfterSave();
  });
}

function goToStudentsPageAfterSave() {
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  document.querySelector('.nav-item[data-page="students"]').classList.add("active");
  showPage("students");
}

function findStudentById(id) {
  return students.find((s) => s.id === id);
}

// Populates the form with an existing student's data for editing.
function editStudent(id) {
  const s = findStudentById(id);
  if (!s) return;

  document.getElementById("studentId").value = s.id;
  document.getElementById("studentName").value = s.name;
  document.getElementById("rollNo").value = s.rollNo;
  document.getElementById("enrollmentNo").value = s.enrollmentNo;
  document.getElementById("admissionNo").value = s.admissionNo;
  document.getElementById("studentClass").value = s.academic.currentClass;
  document.getElementById("studentSection").value = s.academic.section;
  document.getElementById("dob").value = s.dob;
  document.getElementById("gender").value = s.gender;
  document.getElementById("mobile").value = s.mobile;
  document.getElementById("email").value = s.email;
  document.getElementById("bloodGroup").value = s.bloodGroup;
  document.getElementById("aadhaar").value = s.aadhaar || "";

  document.getElementById("fatherName").value = s.father.name;
  document.getElementById("fatherMobile").value = s.father.mobile;
  document.getElementById("fatherOccupation").value = s.father.occupation;
  document.getElementById("motherName").value = s.mother.name;
  document.getElementById("motherMobile").value = s.mother.mobile;
  document.getElementById("motherOccupation").value = s.mother.occupation;
  document.getElementById("guardianName").value = s.guardianName || "";

  document.getElementById("houseNo").value = s.address.houseNo;
  document.getElementById("village").value = s.address.village;
  document.getElementById("postOffice").value = s.address.postOffice;
  document.getElementById("policeStation").value = s.address.policeStation;
  document.getElementById("district").value = s.address.district;
  document.getElementById("state").value = s.address.state;
  document.getElementById("pinCode").value = s.address.pinCode;
  document.getElementById("fullAddress").value = s.address.fullAddress;

  document.getElementById("currentClass").value = s.academic.currentClass;
  document.getElementById("academicSection").value = s.academic.section;
  document.getElementById("session").value = s.academic.session;
  document.getElementById("admissionDate").value = s.academic.admissionDate;
  document.getElementById("previousSchool").value = s.academic.previousSchool || "";
  document.getElementById("studentStatus").value = s.academic.status;

  document.getElementById("totalFee").value = s.fee.totalFee;
  document.getElementById("amountPaid").value = s.fee.amountPaid;
  document.getElementById("remainingFeeDisplay").value = Math.max(0, s.fee.totalFee - s.fee.amountPaid);
  document.getElementById("paymentDate").value = new Date().toISOString().slice(0, 10);

  if (s.photo) {
    document.getElementById("photoImg").src = s.photo;
    document.getElementById("photoImg").style.display = "block";
    document.getElementById("photoPlaceholder").style.display = "none";
  } else {
    document.getElementById("photoImg").style.display = "none";
    document.getElementById("photoPlaceholder").style.display = "block";
  }

  document.getElementById("submitBtn").textContent = "Update Student";
  goToAddStudentPage(s.id);
}


/* ---------------------------------------------------------
   10. DELETE STUDENT (with confirmation dialog)
   --------------------------------------------------------- */

function askDeleteConfirmation(id) {
  activeStudentId = id;
  const student = findStudentById(id);
  document.getElementById("confirmMessage").textContent =
    `Are you sure you want to delete ${student.name}'s record? This cannot be undone.`;
  openModal("confirmModal");
}

function initDeleteConfirmation() {
  document.getElementById("confirmDeleteBtn").addEventListener("click", () => {
    students = students.filter((s) => s.id !== activeStudentId);
    saveStudents();
    closeModal("confirmModal");
    showToast("Student record deleted.", "success");
    renderStudentsTable();
    renderDashboard();
    renderFeeTable();
  });
}


/* ---------------------------------------------------------
   11. MODAL HELPERS (generic open/close)
   --------------------------------------------------------- */

function openModal(id) {
  document.getElementById(id).classList.add("open");
}
function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

function initModalCloseButtons() {
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });
  // Clicking the dark overlay (outside the modal box) also closes it.
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.remove("open");
    });
  });
}


/* ---------------------------------------------------------
   12. STUDENT PROFILE MODAL
   --------------------------------------------------------- */

function openProfile(id) {
  const s = findStudentById(id);
  if (!s) return;
  activeStudentId = id;

  const status = getFeeStatus(s.fee);
  const photoHtml = s.photo
    ? `<img src="${s.photo}" class="profile-photo" alt="${s.name}" />`
    : `<div class="profile-photo" style="display:flex;align-items:center;justify-content:center;font-weight:700;">${getInitials(s.name)}</div>`;

  const paymentRows = (s.fee.payments || []).map((p) => `
      <tr><td>${p.date}</td><td>${formatCurrency(p.amount)}</td><td>${p.mode}</td></tr>
    `).join("") || `<tr><td colspan="3" style="text-align:center;color:var(--ink-soft);">No payments recorded yet.</td></tr>`;

  document.getElementById("profileContent").innerHTML = `
    <div class="profile-header">
      ${photoHtml}
      <div>
        <h2>${s.name}</h2>
        <p>Roll No: ${s.rollNo} &middot; Class ${s.academic.currentClass}-${s.academic.section} &middot; ${s.academic.session}</p>
        <span class="badge ${s.academic.status.toLowerCase()}">${s.academic.status}</span>
        <span class="badge ${status.toLowerCase()}">${status}</span>
      </div>
    </div>

    <div class="profile-section">
      <h4>Personal Information</h4>
      <div class="profile-grid">
        <div class="profile-item"><span>Enrollment No.</span><strong>${s.enrollmentNo}</strong></div>
        <div class="profile-item"><span>Admission No.</span><strong>${s.admissionNo}</strong></div>
        <div class="profile-item"><span>Date of Birth</span><strong>${s.dob}</strong></div>
        <div class="profile-item"><span>Gender</span><strong>${s.gender}</strong></div>
        <div class="profile-item"><span>Mobile</span><strong>${s.mobile}</strong></div>
        <div class="profile-item"><span>Email</span><strong>${s.email}</strong></div>
        <div class="profile-item"><span>Blood Group</span><strong>${s.bloodGroup}</strong></div>
        <div class="profile-item"><span>Aadhaar No.</span><strong>${s.aadhaar || "—"}</strong></div>
      </div>
    </div>

    <div class="profile-section">
      <h4>Parent / Guardian Information</h4>
      <div class="profile-grid">
        <div class="profile-item"><span>Father's Name</span><strong>${s.father.name}</strong></div>
        <div class="profile-item"><span>Father's Mobile</span><strong>${s.father.mobile}</strong></div>
        <div class="profile-item"><span>Father's Occupation</span><strong>${s.father.occupation}</strong></div>
        <div class="profile-item"><span>Mother's Name</span><strong>${s.mother.name}</strong></div>
        <div class="profile-item"><span>Mother's Mobile</span><strong>${s.mother.mobile}</strong></div>
        <div class="profile-item"><span>Mother's Occupation</span><strong>${s.mother.occupation}</strong></div>
        <div class="profile-item"><span>Guardian</span><strong>${s.guardianName || "—"}</strong></div>
      </div>
    </div>

    <div class="profile-section">
      <h4>Address</h4>
      <div class="profile-grid">
        <div class="profile-item"><span>House No.</span><strong>${s.address.houseNo}</strong></div>
        <div class="profile-item"><span>Village/City</span><strong>${s.address.village}</strong></div>
        <div class="profile-item"><span>Post Office</span><strong>${s.address.postOffice}</strong></div>
        <div class="profile-item"><span>Police Station</span><strong>${s.address.policeStation}</strong></div>
        <div class="profile-item"><span>District</span><strong>${s.address.district}</strong></div>
        <div class="profile-item"><span>State</span><strong>${s.address.state}</strong></div>
        <div class="profile-item"><span>PIN Code</span><strong>${s.address.pinCode}</strong></div>
      </div>
      <p style="margin-top:8px; font-size:0.85rem;">${s.address.fullAddress}</p>
    </div>

    <div class="profile-section">
      <h4>Academic Details</h4>
      <div class="profile-grid">
        <div class="profile-item"><span>Session</span><strong>${s.academic.session}</strong></div>
        <div class="profile-item"><span>Admission Date</span><strong>${s.academic.admissionDate}</strong></div>
        <div class="profile-item"><span>Previous School</span><strong>${s.academic.previousSchool || "—"}</strong></div>
      </div>
    </div>

    <div class="profile-section">
      <h4>Fee Details</h4>
      <div class="profile-grid">
        <div class="profile-item"><span>Total Fee</span><strong>${formatCurrency(s.fee.totalFee)}</strong></div>
        <div class="profile-item"><span>Amount Paid</span><strong>${formatCurrency(s.fee.amountPaid)}</strong></div>
        <div class="profile-item"><span>Remaining</span><strong>${formatCurrency(s.fee.totalFee - s.fee.amountPaid)}</strong></div>
      </div>
      <h4 style="margin-top:14px;">Payment History</h4>
      <table class="data-table">
        <thead><tr><th>Date</th><th>Amount</th><th>Mode</th></tr></thead>
        <tbody>${paymentRows}</tbody>
      </table>
    </div>

    <div class="profile-actions">
      <button class="btn-primary" onclick="printStudentDetails('${s.id}')">Print Details</button>
      <button class="btn-secondary" onclick="openIdCard('${s.id}')">View ID Card</button>
    </div>
  `;

  openModal("profileModal");
}


/* ---------------------------------------------------------
   13. FEE MANAGEMENT PAGE
   --------------------------------------------------------- */

function renderFeeTable() {
  const query = document.getElementById("feeSearchInput").value.trim().toLowerCase();
  const tbody = document.getElementById("feeTableBody");
  tbody.innerHTML = "";

  const list = students.filter((s) => !query || s.name.toLowerCase().includes(query));

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--ink-soft);">No students found.</td></tr>`;
    return;
  }

  list.forEach((s) => {
    const status = getFeeStatus(s.fee);
    const remaining = Math.max(0, s.fee.totalFee - s.fee.amountPaid);
    tbody.innerHTML += `
      <tr>
        <td>${s.name}</td>
        <td>${s.academic.currentClass}-${s.academic.section}</td>
        <td>${formatCurrency(s.fee.totalFee)}</td>
        <td>${formatCurrency(s.fee.amountPaid)}</td>
        <td>${formatCurrency(remaining)}</td>
        <td><span class="badge ${status.toLowerCase()}">${status}</span></td>
        <td>
          <div class="row-actions">
            <button class="icon-btn" title="Add Payment" data-fee-action="pay" data-id="${s.id}">+ Pay</button>
            <button class="icon-btn" title="History" data-fee-action="history" data-id="${s.id}">&#128220;</button>
            <button class="icon-btn" title="Print Receipt" data-fee-action="receipt" data-id="${s.id}">&#128424;</button>
          </div>
        </td>
      </tr>`;
  });
}

function initFeeTableActions() {
  document.getElementById("feeTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-fee-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.feeAction;

    if (action === "pay") openPaymentModal(id);
    if (action === "history") openProfile(id); // Profile modal already shows full payment history.
    if (action === "receipt") printFeeReceipt(id);
  });

  document.getElementById("feeSearchInput").addEventListener("input", renderFeeTable);
}

function openPaymentModal(id) {
  activeStudentId = id;
  document.getElementById("paymentStudentId").value = id;
  document.getElementById("newPaymentAmount").value = "";
  document.getElementById("err-newPaymentAmount").textContent = "";
  openModal("paymentModal");
}

function initPaymentSave() {
  document.getElementById("savePaymentBtn").addEventListener("click", () => {
    const id = document.getElementById("paymentStudentId").value;
    const amount = Number(document.getElementById("newPaymentAmount").value);
    const mode = document.getElementById("newPaymentMode").value;
    const student = findStudentById(id);

    if (!amount || amount <= 0 || isNaN(amount)) {
      document.getElementById("err-newPaymentAmount").textContent = "Enter a valid payment amount.";
      return;
    }

    const remaining = student.fee.totalFee - student.fee.amountPaid;
    if (amount > remaining) {
      document.getElementById("err-newPaymentAmount").textContent =
        `Amount exceeds remaining balance of ${formatCurrency(remaining)}.`;
      return;
    }

    // Record the new payment and update totals.
    student.fee.amountPaid += amount;
    student.fee.payments = student.fee.payments || [];
    student.fee.payments.push({
      amount,
      date: new Date().toISOString().slice(0, 10),
      mode,
    });

    saveStudents();
    closeModal("paymentModal");
    showToast(`Payment of ${formatCurrency(amount)} recorded for ${student.name}.`, "success");
    renderFeeTable();
    renderDashboard();
  });
}


/* ---------------------------------------------------------
   14. ID CARD PREVIEW + PRINT
   --------------------------------------------------------- */

function openIdCard(id) {
  const s = findStudentById(id);
  if (!s) return;
  activeStudentId = id;

  const photoHtml = s.photo
    ? `<img src="${s.photo}" class="id-card-photo" alt="${s.name}" />`
    : `<div class="id-card-photo" style="display:flex;align-items:center;justify-content:center;font-weight:700;">${getInitials(s.name)}</div>`;

  document.getElementById("idCardContent").innerHTML = `
    <div class="id-card">
      <div class="id-card-head">
        <div class="brand-seal">V</div>
        <h4>Vidyalaya School ID</h4>
      </div>
      <div class="id-card-body">
        ${photoHtml}
        <div class="id-card-details">
          <p><strong>${s.name}</strong></p>
          <p>Class: ${s.academic.currentClass}-${s.academic.section}</p>
          <p>Roll No: ${s.rollNo}</p>
          <p>Admission No: ${s.admissionNo}</p>
          <p>DOB: ${s.dob}</p>
          <p>Blood Group: ${s.bloodGroup}</p>
        </div>
      </div>
      <div class="id-card-footer">Valid for Session ${s.academic.session}</div>
    </div>
  `;
  openModal("idCardModal");
}

function initIdCardPrint() {
  document.getElementById("printIdCardBtn").addEventListener("click", () => {
    const cardHtml = document.getElementById("idCardContent").innerHTML;
    document.getElementById("printArea").innerHTML = cardHtml;
    window.print();
  });
}


/* ---------------------------------------------------------
   15. PRINT STUDENT DETAILS / FEE RECEIPT
   --------------------------------------------------------- */

// Builds a print-friendly summary of a full student profile.
function printStudentDetails(id) {
  const s = findStudentById(id);
  if (!s) return;

  document.getElementById("printArea").innerHTML = `
    <h2>${s.name} — Student Details</h2>
    <p>Roll No: ${s.rollNo} | Class: ${s.academic.currentClass}-${s.academic.section} | Session: ${s.academic.session}</p>
    <hr/>
    <h3>Personal Information</h3>
    <p>DOB: ${s.dob} | Gender: ${s.gender} | Blood Group: ${s.bloodGroup}</p>
    <p>Mobile: ${s.mobile} | Email: ${s.email}</p>
    <h3>Parent Details</h3>
    <p>Father: ${s.father.name} (${s.father.mobile}), ${s.father.occupation}</p>
    <p>Mother: ${s.mother.name} (${s.mother.mobile}), ${s.mother.occupation}</p>
    <h3>Address</h3>
    <p>${s.address.fullAddress}, ${s.address.village}, ${s.address.district}, ${s.address.state} - ${s.address.pinCode}</p>
    <h3>Fee Summary</h3>
    <p>Total Fee: ${formatCurrency(s.fee.totalFee)} | Paid: ${formatCurrency(s.fee.amountPaid)} | Remaining: ${formatCurrency(s.fee.totalFee - s.fee.amountPaid)}</p>
  `;
  window.print();
}

// Builds a print-friendly fee receipt for the latest payment.
function printFeeReceipt(id) {
  const s = findStudentById(id);
  if (!s) return;
  const lastPayment = (s.fee.payments || [])[s.fee.payments.length - 1];

  document.getElementById("printArea").innerHTML = `
    <h2>Fee Receipt</h2>
    <p>Student: ${s.name} | Class: ${s.academic.currentClass}-${s.academic.section} | Roll No: ${s.rollNo}</p>
    <hr/>
    <p>Total Fee: ${formatCurrency(s.fee.totalFee)}</p>
    <p>Amount Paid (Total): ${formatCurrency(s.fee.amountPaid)}</p>
    <p>Remaining Balance: ${formatCurrency(s.fee.totalFee - s.fee.amountPaid)}</p>
    ${lastPayment ? `<p>Last Payment: ${formatCurrency(lastPayment.amount)} on ${lastPayment.date} via ${lastPayment.mode}</p>` : ""}
    <p style="margin-top:20px;">Thank you for your payment.</p>
  `;
  window.print();
}


/* ---------------------------------------------------------
   16. CSV EXPORT
   --------------------------------------------------------- */

function exportStudentsToCsv() {
  if (students.length === 0) {
    showToast("No student data available to export.", "error");
    return;
  }

  const headers = [
    "Name", "Roll No", "Enrollment No", "Admission No", "Class", "Section",
    "Mobile", "Email", "Father's Name", "Mother's Name", "Total Fee", "Amount Paid", "Remaining Fee", "Fee Status",
  ];

  const rows = students.map((s) => [
    s.name, s.rollNo, s.enrollmentNo, s.admissionNo, s.academic.currentClass, s.academic.section,
    s.mobile, s.email, s.father.name, s.mother.name, s.fee.totalFee, s.fee.amountPaid,
    Math.max(0, s.fee.totalFee - s.fee.amountPaid), getFeeStatus(s.fee),
  ]);

  // Escape commas/quotes so the CSV stays valid.
  const escapeCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "vidyalaya_students.csv";
  link.click();

  showToast("Student data exported as CSV.", "success");
}


/* ---------------------------------------------------------
   17. DASHBOARD CHARTS (Hand-drawn on <canvas>, no libraries)
   --------------------------------------------------------- */

function renderCharts() {
  renderClassChart();
  renderFeeChart();
}

// A simple vertical bar chart showing number of students per class.
function renderClassChart() {
  const canvas = document.getElementById("classChart");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const counts = {};
  students.forEach((s) => {
    const cls = s.academic.currentClass || "N/A";
    counts[cls] = (counts[cls] || 0) + 1;
  });

  const labels = Object.keys(counts);
  const values = Object.values(counts);
  const maxValue = Math.max(1, ...values);

  const padding = 40;
  const chartWidth = canvas.width - padding * 2;
  const chartHeight = canvas.height - padding * 2;
  const barWidth = labels.length ? chartWidth / labels.length * 0.6 : 0;
  const gap = labels.length ? chartWidth / labels.length : 0;

  // Draw axis line
  ctx.strokeStyle = "#c9972b";
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, canvas.height - padding);
  ctx.lineTo(canvas.width - padding, canvas.height - padding);
  ctx.stroke();

  if (labels.length === 0) {
    ctx.fillStyle = "#5c6379";
    ctx.font = "13px Inter";
    ctx.fillText("No data yet — add a student to see this chart.", padding, canvas.height / 2);
    return;
  }

  labels.forEach((label, i) => {
    const value = values[i];
    const barHeight = (value / maxValue) * chartHeight;
    const x = padding + i * gap + (gap - barWidth) / 2;
    const y = canvas.height - padding - barHeight;

    ctx.fillStyle = "#16213e";
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = "#1a1f36";
    ctx.font = "12px Inter";
    ctx.textAlign = "center";
    ctx.fillText(label, x + barWidth / 2, canvas.height - padding + 16);
    ctx.fillText(value, x + barWidth / 2, y - 6);
  });
}

// A simple pie chart showing Paid / Partial / Pending breakdown.
function renderFeeChart() {
  const canvas = document.getElementById("feeChart");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const counts = { Paid: 0, Partial: 0, Pending: 0 };
  students.forEach((s) => { counts[getFeeStatus(s.fee)]++; });

  const total = students.length;
  const colors = { Paid: "#2f8a5b", Partial: "#d98e04", Pending: "#c0392b" };
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = Math.min(canvas.width, canvas.height) / 2 - 40;

  if (total === 0) {
    ctx.fillStyle = "#5c6379";
    ctx.font = "13px Inter";
    ctx.textAlign = "center";
    ctx.fillText("No data yet — add a student to see this chart.", centerX, centerY);
    return;
  }

  let startAngle = -Math.PI / 2;
  Object.keys(counts).forEach((key) => {
    const sliceAngle = (counts[key] / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
    ctx.closePath();
    ctx.fillStyle = colors[key];
    ctx.fill();
    startAngle += sliceAngle;
  });

  // Legend below the pie
  let legendY = canvas.height - 20;
  let legendX = 20;
  ctx.font = "12px Inter";
  ctx.textAlign = "left";
  Object.keys(counts).forEach((key) => {
    ctx.fillStyle = colors[key];
    ctx.fillRect(legendX, legendY, 10, 10);
    ctx.fillStyle = "#1a1f36";
    ctx.fillText(`${key} (${counts[key]})`, legendX + 14, legendY + 9);
    legendX += 110;
  });
}


/* ---------------------------------------------------------
   18. DARK / LIGHT MODE TOGGLE
   --------------------------------------------------------- */

function initThemeToggle() {
  const savedTheme = localStorage.getItem("vidyalaya_theme") || "light";
  applyTheme(savedTheme);

  document.getElementById("darkModeToggle").addEventListener("click", () => {
    const current = document.body.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("vidyalaya_theme", next);
  });
}

function applyTheme(theme) {
  if (theme === "dark") {
    document.body.setAttribute("data-theme", "dark");
    document.getElementById("themeIcon").textContent = "🌙";
    document.getElementById("themeLabel").textContent = "Dark Mode";
  } else {
    document.body.removeAttribute("data-theme");
    document.getElementById("themeIcon").textContent = "☀";
    document.getElementById("themeLabel").textContent = "Light Mode";
  }
  // Charts use hard-coded colors, so redraw them whenever the theme changes.
  if (document.getElementById("page-reports").classList.contains("active")) {
    renderCharts();
  }
}


/* ---------------------------------------------------------
   19. REPORTS PAGE BUTTON BINDINGS
   --------------------------------------------------------- */

function initReportButtons() {
  document.getElementById("exportCsvBtn").addEventListener("click", exportStudentsToCsv);

  document.getElementById("exportPdfBtn").addEventListener("click", () => {
    // Builds a print-friendly full student list; the browser's "Save as PDF"
    // option in the print dialog is used to produce the actual PDF file.
    const rows = students.map((s) => `
      <tr>
        <td>${s.name}</td><td>${s.rollNo}</td><td>${s.academic.currentClass}-${s.academic.section}</td>
        <td>${formatCurrency(s.fee.totalFee)}</td><td>${formatCurrency(s.fee.amountPaid)}</td>
        <td>${formatCurrency(Math.max(0, s.fee.totalFee - s.fee.amountPaid))}</td>
      </tr>`).join("");

    document.getElementById("printArea").innerHTML = `
      <h2>Vidyalaya — Full Student Report</h2>
      <table border="1" cellpadding="6" cellspacing="0" style="width:100%; border-collapse:collapse;">
        <thead><tr><th>Name</th><th>Roll No</th><th>Class</th><th>Total Fee</th><th>Paid</th><th>Remaining</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    window.print();
  });
}


/* ---------------------------------------------------------
   20. INITIAL APP STARTUP
   --------------------------------------------------------- */

function initApp() {
  loadStudents();

  initNavigation();
  initDashboardSearch();
  initTableActions();
  initGlobalSearch();
  initPhotoUpload();
  initFeeAutoCalculate();
  initStudentFormSubmit();
  initDeleteConfirmation();
  initModalCloseButtons();
  initFeeTableActions();
  initPaymentSave();
  initIdCardPrint();
  initReportButtons();
  initThemeToggle();

  // Default payment date field to today for new students.
  document.getElementById("paymentDate").value = new Date().toISOString().slice(0, 10);

  renderDashboard();

  // Hide the loading overlay once everything is ready.
  setTimeout(() => {
    document.getElementById("loadingOverlay").classList.add("hidden");
  }, 500);
}

// Kick everything off once the DOM is fully parsed.
document.addEventListener("DOMContentLoaded", initApp);
