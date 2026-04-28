"use strict";

const STORAGE_KEY = "environment-governance-demo";
const IDLE_WARNING_DAYS = 2;
let pendingOccupiedEnvironmentId = "";

const defaultEnvironments = [
  {
    id: "dev",
    name: "Development",
    accountId: "111111111111",
    adminEmail: "dev-admin@company.com",
    status: "Free",
    ownerEmail: "",
    purpose: "",
    bookedFrom: "",
    bookedTill: "",
    lastActivityAt: "",
    additionalUsers: [],
  },
  {
    id: "testing",
    name: "Testing",
    accountId: "222222222222",
    adminEmail: "testing-admin@company.com",
    status: "Booked",
    ownerEmail: "tejaswini@company.com",
    purpose: "Testing ingestion changes",
    bookedFrom: getDateOffset(-1),
    bookedTill: getDateOffset(1),
    lastActivityAt: getDateOffset(0),
    additionalUsers: [],
  },
  {
    id: "qa",
    name: "QA",
    accountId: "333333333333",
    adminEmail: "qa-admin@company.com",
    status: "Booked",
    ownerEmail: "amit@company.com",
    purpose: "API validation",
    bookedFrom: getDateOffset(-4),
    bookedTill: getDateOffset(-1),
    lastActivityAt: getDateOffset(-3),
    additionalUsers: [],
  },
  {
    id: "preprod",
    name: "Preprod",
    accountId: "444444444444",
    adminEmail: "preprod-admin@company.com",
    status: "Free",
    ownerEmail: "",
    purpose: "",
    bookedFrom: "",
    bookedTill: "",
    lastActivityAt: "",
    additionalUsers: [],
  },
];

const elements = {
  bookingForm: document.querySelector("#bookingForm"),
  environmentSelect: document.querySelector("#environmentSelect"),
  ownerEmail: document.querySelector("#ownerEmail"),
  adminEmail: document.querySelector("#adminEmail"),
  purpose: document.querySelector("#purpose"),
  bookedFrom: document.querySelector("#bookedFrom"),
  bookedTill: document.querySelector("#bookedTill"),
  bookingWarning: document.querySelector("#bookingWarning"),
  bookingWarningText: document.querySelector("#bookingWarningText"),
  continueBookingButton: document.querySelector("#continueBookingButton"),
  chooseDifferentButton: document.querySelector("#chooseDifferentButton"),
  formMessage: document.querySelector("#formMessage"),
  environmentGrid: document.querySelector("#environmentGrid"),
  notificationList: document.querySelector("#notificationList"),
  totalCount: document.querySelector("#totalCount"),
  bookedCount: document.querySelector("#bookedCount"),
  freeCount: document.querySelector("#freeCount"),
  attentionCount: document.querySelector("#attentionCount"),
  auditButton: document.querySelector("#auditButton"),
  resetDemoButton: document.querySelector("#resetDemoButton"),
};

initialize();

function initialize() {
  elements.bookedFrom.value = getDateOffset(0);
  elements.bookedTill.value = getDateOffset(2);
  elements.bookingForm.addEventListener("submit", handleBooking);
  elements.environmentSelect.addEventListener("change", hideBookingWarning);
  elements.continueBookingButton.addEventListener("click", continueWithOccupiedEnvironment);
  elements.chooseDifferentButton.addEventListener("click", chooseDifferentEnvironment);
  elements.auditButton.addEventListener("click", handleAudit);
  elements.resetDemoButton.addEventListener("click", resetDemoData);
  render();
}

function render() {
  const environments = getEnvironments();
  renderEnvironmentOptions(environments);
  renderSummary(environments);
  renderNotifications(environments);
  renderEnvironmentCards(environments);
}

function getEnvironments() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    saveEnvironments(defaultEnvironments);
    return structuredClone(defaultEnvironments);
  }

  try {
    return normalizeEnvironments(JSON.parse(saved));
  } catch {
    saveEnvironments(defaultEnvironments);
    return structuredClone(defaultEnvironments);
  }
}

function saveEnvironments(environments) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(environments));
}

function normalizeEnvironments(environments) {
  return environments.map((environment) => ({
    ...environment,
    additionalUsers: Array.isArray(environment.additionalUsers) ? environment.additionalUsers : [],
  }));
}

function renderEnvironmentOptions(environments) {
  const selectedValue = elements.environmentSelect.value;
  elements.environmentSelect.replaceChildren();

  environments.forEach((environment) => {
    const option = document.createElement("option");
    option.value = environment.id;
    option.textContent = `${environment.name} - ${environment.accountId}`;
    elements.environmentSelect.appendChild(option);
  });

  if (selectedValue) {
    elements.environmentSelect.value = selectedValue;
  }
}

function renderSummary(environments) {
  const notifications = getNotifications(environments);
  const booked = environments.filter((environment) => environment.status === "Booked");
  const free = environments.filter((environment) => environment.status === "Free");

  elements.totalCount.textContent = String(environments.length);
  elements.bookedCount.textContent = String(booked.length);
  elements.freeCount.textContent = String(free.length);
  elements.attentionCount.textContent = String(notifications.length);
}

function renderNotifications(environments) {
  const notifications = getNotifications(environments);
  elements.notificationList.replaceChildren();

  if (notifications.length === 0) {
    const empty = document.createElement("div");
    empty.className = "notification";
    empty.innerHTML = "<strong>No alerts</strong><p>All booked environments are within expected usage.</p>";
    elements.notificationList.appendChild(empty);
    return;
  }

  notifications.forEach((notification) => {
    const item = document.createElement("div");
    item.className = `notification ${notification.level}`;

    const title = document.createElement("strong");
    title.textContent = notification.title;

    const message = document.createElement("p");
    message.textContent = notification.message;

    item.append(title, message);
    elements.notificationList.appendChild(item);
  });
}

function renderEnvironmentCards(environments) {
  elements.environmentGrid.replaceChildren();

  environments.forEach((environment) => {
    const card = document.createElement("article");
    card.className = "environment-card";

    const status = getEnvironmentStatus(environment);

    const topLine = document.createElement("div");
    topLine.className = "card-topline";

    const title = document.createElement("h3");
    title.textContent = environment.name;

    const pill = document.createElement("span");
    pill.className = `status-pill ${status.className}`;
    pill.textContent = status.label;

    topLine.append(title, pill);

    const meta = document.createElement("div");
    meta.className = "meta-list";
    meta.append(
      createMeta("AWS Account", environment.accountId),
      createMeta("Owner", environment.ownerEmail || "-"),
      createMeta("Admin", environment.adminEmail || "-"),
      createMeta("Purpose", environment.purpose || "-"),
      createMeta("Booked", formatRange(environment.bookedFrom, environment.bookedTill)),
      createMeta("In Use From", getBookedDaysText(environment)),
      createMeta("Idle Days", getIdleDaysText(environment)),
    );

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const activityButton = document.createElement("button");
    activityButton.type = "button";
    activityButton.className = "secondary-button";
    activityButton.textContent = "Mark Activity Today";
    activityButton.addEventListener("click", () => markActivity(environment.id));

    const releaseButton = document.createElement("button");
    releaseButton.type = "button";
    releaseButton.className = "danger-button";
    releaseButton.textContent = "Release";
    releaseButton.addEventListener("click", () => releaseEnvironment(environment.id));

    actions.append(activityButton, releaseButton);
    card.append(topLine, meta, createUsersList(environment), actions);
    elements.environmentGrid.appendChild(card);
  });
}

function handleBooking(event) {
  event.preventDefault();

  const environments = getEnvironments();
  const selectedId = elements.environmentSelect.value;
  const selectedEnvironment = environments.find((environment) => environment.id === selectedId);

  if (!selectedEnvironment) {
    showMessage("Please select a valid environment.");
    return;
  }

  if (elements.bookedTill.value < elements.bookedFrom.value) {
    showMessage("Booked Till date must be after Booked From date.");
    return;
  }

  if (selectedEnvironment.status === "Booked") {
    showOccupiedEnvironmentWarning(selectedEnvironment);
    return;
  }

  bookFreeEnvironment(selectedEnvironment);
  saveEnvironments(environments);
  showMessage(`${selectedEnvironment.name} booked by ${selectedEnvironment.ownerEmail}.`);
  resetBookingForm();
  render();
}

function handleAudit() {
  const environments = getEnvironments();
  const notifications = getNotifications(environments);
  showMessage(`Audit complete. ${notifications.length} environment(s) need attention.`);
  render();
}

function showOccupiedEnvironmentWarning(environment) {
  pendingOccupiedEnvironmentId = environment.id;
  elements.bookingWarningText.textContent = `${environment.name} is already occupied by ${environment.ownerEmail || "another user"}. If you continue, your details will be added as an additional user. The existing booking will not be overwritten.`;
  elements.bookingWarning.hidden = false;
  showMessage("Please confirm whether you want to continue with the occupied environment.");
}

function hideBookingWarning() {
  pendingOccupiedEnvironmentId = "";
  elements.bookingWarning.hidden = true;
  elements.bookingWarningText.textContent = "";
}

function continueWithOccupiedEnvironment() {
  const environments = getEnvironments();
  const selectedEnvironment = environments.find((environment) => environment.id === pendingOccupiedEnvironmentId);

  if (!selectedEnvironment) {
    showMessage("Please select a valid environment.");
    hideBookingWarning();
    return;
  }

  const added = addAdditionalUser(selectedEnvironment);

  saveEnvironments(environments);
  showMessage(
    added
      ? `${elements.ownerEmail.value} was added as an additional user for ${selectedEnvironment.name}. Existing booking was not overwritten.`
      : `${elements.ownerEmail.value} already has access to ${selectedEnvironment.name}. Existing booking was not overwritten.`,
  );
  resetBookingForm();
  hideBookingWarning();
  render();
}

function chooseDifferentEnvironment() {
  const environments = getEnvironments();
  const selectedEnvironment = environments.find((environment) => environment.id === pendingOccupiedEnvironmentId);
  const environmentName = selectedEnvironment ? selectedEnvironment.name : "This environment";

  hideBookingWarning();
  showMessage(`${environmentName} is already occupied. Please choose a different environment.`);
  elements.environmentSelect.focus();
}

function bookFreeEnvironment(environment) {
  environment.status = "Booked";
  environment.ownerEmail = sanitizeInput(elements.ownerEmail.value);
  environment.adminEmail = sanitizeInput(elements.adminEmail.value);
  environment.purpose = sanitizeInput(elements.purpose.value);
  environment.bookedFrom = elements.bookedFrom.value;
  environment.bookedTill = elements.bookedTill.value;
  environment.lastActivityAt = getDateOffset(0);
  environment.additionalUsers = [];
}

function resetBookingForm() {
  elements.bookingForm.reset();
  elements.bookedFrom.value = getDateOffset(0);
  elements.bookedTill.value = getDateOffset(2);
}

function resetDemoData() {
  saveEnvironments(defaultEnvironments);
  hideBookingWarning();
  showMessage("Demo data reset.");
  render();
}

function releaseEnvironment(environmentId) {
  const environments = getEnvironments();
  const selectedEnvironment = environments.find((environment) => environment.id === environmentId);

  if (!selectedEnvironment) {
    return;
  }

  selectedEnvironment.status = "Free";
  selectedEnvironment.ownerEmail = "";
  selectedEnvironment.purpose = "";
  selectedEnvironment.bookedFrom = "";
  selectedEnvironment.bookedTill = "";
  selectedEnvironment.lastActivityAt = "";
  selectedEnvironment.additionalUsers = [];

  saveEnvironments(environments);
  showMessage(`${selectedEnvironment.name} released.`);
  render();
}

function markActivity(environmentId) {
  const environments = getEnvironments();
  const selectedEnvironment = environments.find((environment) => environment.id === environmentId);

  if (!selectedEnvironment) {
    return;
  }

  selectedEnvironment.lastActivityAt = getDateOffset(0);
  saveEnvironments(environments);
  showMessage(`Activity updated for ${selectedEnvironment.name}.`);
  render();
}

function getNotifications(environments) {
  const notifications = [];

  environments.forEach((environment) => {
    if (environment.status !== "Booked") {
      return;
    }

    const idleDays = getDaysSince(environment.lastActivityAt);
    const isExpired = environment.bookedTill && environment.bookedTill < getDateOffset(0);

    if (isExpired) {
      notifications.push({
        level: "danger",
        title: `${environment.name} booking expired`,
        message: `Notify ${environment.ownerEmail} and ${environment.adminEmail}. Booking ended on ${environment.bookedTill}.`,
      });
      return;
    }

    if (idleDays >= IDLE_WARNING_DAYS) {
      notifications.push({
        level: "warning",
        title: `${environment.name} has no recent activity`,
        message: `Notify ${environment.ownerEmail} and ${environment.adminEmail}. No activity from last ${idleDays} day(s).`,
      });
    }
  });

  return notifications;
}

function getEnvironmentStatus(environment) {
  if (environment.status === "Free") {
    return { label: "Free", className: "status-free" };
  }

  if (environment.bookedTill && environment.bookedTill < getDateOffset(0)) {
    return { label: "Needs Attention", className: "status-attention" };
  }

  const idleDays = getDaysSince(environment.lastActivityAt);

  if (idleDays >= IDLE_WARNING_DAYS) {
    return { label: "Idle", className: "status-attention" };
  }

  return { label: "Booked", className: "status-booked" };
}

function createMeta(label, value) {
  const item = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = `${label}: `;
  item.append(strong, document.createTextNode(value));
  return item;
}

function createUsersList(environment) {
  const wrapper = document.createElement("div");
  wrapper.className = "user-list";

  const title = document.createElement("p");
  title.className = "user-list-title";
  title.textContent = "Users on this environment";
  wrapper.appendChild(title);

  if (environment.status !== "Booked" || !environment.ownerEmail) {
    const empty = document.createElement("p");
    empty.className = "user-item";
    empty.textContent = "No users currently assigned.";
    wrapper.appendChild(empty);
    return wrapper;
  }

  wrapper.appendChild(createUserItem("Primary owner", environment.ownerEmail, environment.purpose, environment.bookedFrom, environment.bookedTill));

  environment.additionalUsers.forEach((user, index) => {
    wrapper.appendChild(createUserItem(`Additional user ${index + 1}`, user.ownerEmail, user.purpose, user.bookedFrom, user.bookedTill));
  });

  return wrapper;
}

function createUserItem(label, ownerEmail, purpose, bookedFrom, bookedTill) {
  const item = document.createElement("p");
  item.className = "user-item";

  const strong = document.createElement("strong");
  strong.textContent = `${label}: `;
  item.append(
    strong,
    document.createTextNode(`${ownerEmail} | ${purpose || "-"} | ${formatRange(bookedFrom, bookedTill)}`),
  );

  return item;
}

function addAdditionalUser(environment) {
  const ownerEmail = sanitizeInput(elements.ownerEmail.value);
  const existingUser = [environment.ownerEmail, ...environment.additionalUsers.map((user) => user.ownerEmail)].some(
    (email) => email.toLowerCase() === ownerEmail.toLowerCase(),
  );

  if (existingUser) {
    return false;
  }

  environment.additionalUsers.push({
    ownerEmail,
    adminEmail: sanitizeInput(elements.adminEmail.value),
    purpose: sanitizeInput(elements.purpose.value),
    bookedFrom: elements.bookedFrom.value,
    bookedTill: elements.bookedTill.value,
    addedAt: getDateOffset(0),
  });

  return true;
}

function getAdditionalUsersText(environment) {
  if (!environment.additionalUsers || environment.additionalUsers.length === 0) {
    return "-";
  }

  return environment.additionalUsers.map((user) => `${user.ownerEmail} (${user.purpose})`).join(", ");
}

function formatRange(from, till) {
  if (!from && !till) {
    return "-";
  }

  return `${from || "-"} to ${till || "-"}`;
}

function getBookedDaysText(environment) {
  if (environment.status !== "Booked" || !environment.bookedFrom) {
    return "-";
  }

  const days = getDaysSince(environment.bookedFrom);
  return `${days} day(s)`;
}

function getIdleDaysText(environment) {
  if (environment.status !== "Booked" || !environment.lastActivityAt) {
    return "-";
  }

  return `${getDaysSince(environment.lastActivityAt)} day(s)`;
}

function getDaysSince(dateValue) {
  if (!dateValue) {
    return 0;
  }

  const start = new Date(`${dateValue}T00:00:00`);
  const today = new Date(`${getDateOffset(0)}T00:00:00`);
  const difference = today.getTime() - start.getTime();
  return Math.max(0, Math.floor(difference / 86400000));
}

function getDateOffset(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function sanitizeInput(value) {
  return value.trim().replace(/\s+/g, " ");
}

function showMessage(message) {
  elements.formMessage.textContent = message;
}
