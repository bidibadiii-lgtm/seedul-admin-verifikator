(function () {
  "use strict";
  if (!window.SeedulAuth || !window.SeedulAuth.requireRole("verifikator")) return;
  window.SeedulDashboard.init("verifikator");
}());
