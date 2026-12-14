<?php
$topRole = $currentUser['role'] ?? 'Member';
$topInitials = $userInitials ?? 'US';
?>
<header id="topbar">
  <button class="topbar-toggle" onclick="toggleSidebar()">
    <i class="fa-solid fa-bars"></i>
  </button>
  <div class="topbar-title" id="topbar-title">Dashboard</div>
  <div class="topbar-actions">
    <div class="role-pill" id="topbar-role-badge"><?= htmlspecialchars($topRole) ?></div>
    <button type="button" class="topbar-btn topbar-logout-mobile" onclick="doLogout()" title="Keluar" aria-label="Keluar">
      <i class="fa-solid fa-right-from-bracket"></i>
    </button>
    <div class="topbar-avatar" id="top-avatar"><?= htmlspecialchars($topInitials) ?></div>
  </div>
</header>
