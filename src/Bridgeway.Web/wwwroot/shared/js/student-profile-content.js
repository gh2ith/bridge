/* Profile markup for the student workspace's embedded view. */
(() => {
  'use strict';
  window.BridgewayStudentProfileContent = () => {
    const template = document.createElement('template');
    template.innerHTML = `
    <div id="student-profile-details" class="student-profile-layout">
      <section class="profile-identity" aria-label="Student identity">
        <div class="profile-avatar" aria-hidden="true"></div>
        <div class="profile-identity-copy">
          <h2></h2>
          <p></p>
          <div class="profile-identity-meta" hidden><span></span></div>
        </div>
      </section>

      <section class="profile-panel profile-personal" aria-labelledby="profilePersonalTitle">
        <header class="profile-panel-heading"><h2 id="profilePersonalTitle">Personal details</h2><p>Your contact information, professional introduction, and skills.</p></header>
        <form id="studentProfileForm">
          <div class="profile-fields">
            <div class="bw-form-group">
              <label class="bw-form-label" for="profileFullName">Full name <span class="profile-field-note">Read-only</span></label>
              <input type="text" id="profileFullName" class="bw-input" autocomplete="name" readonly>
            </div>
            <div class="bw-form-group">
              <label class="bw-form-label" for="profileDisplayName">Display name</label>
              <input type="text" id="profileDisplayName" class="bw-input" autocomplete="nickname" maxlength="160" disabled>
            </div>
            <div class="bw-form-group">
              <label class="bw-form-label" for="profilePhone">Mobile number</label>
              <input type="tel" id="profilePhone" class="bw-input" autocomplete="tel" disabled>
            </div>
            <div class="bw-form-group profile-field-wide">
              <label class="bw-form-label" for="profileEmail">Institutional email <span class="profile-field-note">Read-only</span></label>
              <input type="email" id="profileEmail" class="bw-input" readonly autocomplete="email">
            </div>
          </div>
          <div class="profile-bio">
            <label class="bw-form-label" for="profileBio">Professional summary</label>
            <p id="profileBioHelp">A short introduction included on your company applications.</p>
            <textarea id="profileBio" class="bw-textarea" aria-describedby="profileBioHelp" maxlength="3000" disabled></textarea>
          </div>
          <section class="profile-skills-panel" id="profileSkillsPanel">
            <label class="bw-form-label" for="profileSkills">My skills</label>
            <p id="profileSkillsHelp">Enter one skill per line, up to 20 skills. Your saved skills are copied into each application when you submit it.</p>
            <textarea id="profileSkills" class="bw-textarea" rows="5" aria-describedby="profileSkillsHelp" disabled></textarea>
          </section>
          <footer class="profile-form-footer">
            <div><small id="studentProfileStatus" role="status">Loading your profile…</small>
              <button type="button" id="reloadStudentProfile" class="bw-tag-btn" hidden>Load latest profile</button></div>
            <div><a href="/Student/Dashboard" class="profile-cancel">Cancel</a><button type="submit" class="company-primary" disabled>Save profile changes</button></div>
          </footer>
        </form>
      </section>

      <div class="profile-records">
        <section class="profile-panel student-cv" id="student-cv" aria-labelledby="studentCvTitle">
          <header class="profile-panel-heading student-cv-heading"><div><h2 id="studentCvTitle">Your CV</h2></div></header>
          <div class="cv-upload-area">
            <i class="bi bi-file-earmark-arrow-up" aria-hidden="true"></i>
            <label class="bw-form-label" for="studentCvFile">Select your CV</label>
            <span>PDF, DOC or DOCX · Up to 5 MB</span>
            <input type="file" id="studentCvFile" accept=".pdf,.doc,.docx" disabled aria-describedby="studentCvHelp studentCvStatus">
          </div>
          <div class="student-cv-file"><p id="studentCvStatus" role="status">Loading CV details…</p><button type="button" class="bw-tag-btn" id="removeStudentCv" data-confirmation="custom" hidden>Remove CV</button></div>
          <p id="studentCvHelp" class="cv-preview-note">AI matching is not connected yet. Bridgeway records the file name and size.</p>
          <p id="studentCvFeedback" role="status"></p>
          <button type="button" id="retryStudentCv" class="bw-tag-btn" hidden>Retry CV selection</button>
          <a class="profile-text-link" href="/Student/Dashboard#tab-opportunities">Browse opportunities <i class="bi bi-arrow-up-right" aria-hidden="true"></i></a>
        </section>

        <section class="profile-panel" aria-labelledby="profileAcademicTitle" hidden>
          <header class="profile-panel-heading"><h2 id="profileAcademicTitle">Academic record</h2><p>Read-only</p></header>
          <dl class="profile-academic">
            <div><dt>Faculty</dt><dd id="profileFaculty"></dd></div>
            <div><dt>Department</dt><dd id="profileDept"></dd></div>
            <div><dt>Cumulative GPA</dt><dd id="profileGpa"></dd></div>
            <div><dt>Study year</dt><dd id="profileStudyYear"></dd></div>
          </dl>
        </section>
      </div>

    </div>
    `;
    return template.content.firstElementChild;
  };
})();
