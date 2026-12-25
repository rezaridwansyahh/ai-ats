# Changelog

## [1.9.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.8.3...v1.9.0) (2026-12-25)

### Features

* **careers:** add bumilindo logo as career page fallback ([e754f03](https://github.com/rezaridwansyahh/ai-ats/commit/e754f03bcac153ac091ea54ab2ffb62ddf6362da))
* **careers:** align career page layout with the careers prototype ([dac131e](https://github.com/rezaridwansyahh/ai-ats/commit/dac131e8f02c832670a8dbc8caf2fab89cb98fee))
* **careers:** revamp career page with per-tenant branding ([5217639](https://github.com/rezaridwansyahh/ai-ats/commit/52176390abe574fcb1cd0f79a5b67ebda6c7a4f8))

### Bug Fixes

* ui ux unggah dokumen menu ask_hr ([ef8fb4f](https://github.com/rezaridwansyahh/ai-ats/commit/ef8fb4ff9491fed2edf65630e9ae73f78300df5b))

## [1.8.3](https://github.com/rezaridwansyahh/ai-ats/compare/v1.8.2...v1.8.3) (2026-12-13)

### Performance

* **report-candidate:** paginate and search candidates on the server ([ec54a05](https://github.com/rezaridwansyahh/ai-ats/commit/ec54a059b781fa35a8fe45be3faf3fe6d5cd1ca7))

## [1.8.2](https://github.com/rezaridwansyahh/ai-ats/compare/v1.8.1...v1.8.2) (2026-12-13)

### Bug Fixes

* **candidate-pipeline:** restrict all routes to the caller's company ([004c823](https://github.com/rezaridwansyahh/ai-ats/commit/004c82373648985d4dca1a02a9e5796f337cfff9))
* **report-candidate:** show only the screening score of the candidate's job ([eb33e04](https://github.com/rezaridwansyahh/ai-ats/commit/eb33e048b4bcb11f4c0032ce9df3e40822058019))

## [1.8.1](https://github.com/rezaridwansyahh/ai-ats/compare/v1.8.0...v1.8.1) (2026-12-13)

### Bug Fixes

* **landing:** read reCAPTCHA keys from the shared backend env file ([b883b85](https://github.com/rezaridwansyahh/ai-ats/commit/b883b85ea01e954cc99dbb96916c0efc32f105d2))

## [1.8.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.7.0...v1.8.0) (2026-12-13)

### Features

* **auth:** add reCAPTCHA checkbox to login and register ([d91f419](https://github.com/rezaridwansyahh/ai-ats/commit/d91f41921a10f108d5092ddc39c5f661661006e9))

### Bug Fixes

* **frontend:** resolve duplicate sidebar keys and stepper fallback ([82a4bb2](https://github.com/rezaridwansyahh/ai-ats/commit/82a4bb2740837453f979a791a6618f6203460c99))

## [1.7.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.6.0...v1.7.0) (2026-12-13)

### Features

* **frontend:** add show/hide toggle to password fields ([172a3d4](https://github.com/rezaridwansyahh/ai-ats/commit/172a3d44962c1715f9c160049b0ee2c69f32cc35))

### Bug Fixes

* **people-hub:** add missing database migration and run it on deploy ([2f12fdc](https://github.com/rezaridwansyahh/ai-ats/commit/2f12fdcd03355451ec9d5fb25ddd1a2047c10691))

## [1.6.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.5.2...v1.6.0) (2026-12-08)

### Features

* **export:** Add new crud for export candidate data ([35a7260](https://github.com/rezaridwansyahh/ai-ats/commit/35a726074241dfb15b3cdc7036afe8de57a7f163))
* **job:** add Excel export button to job detail candidate ([348ae95](https://github.com/rezaridwansyahh/ai-ats/commit/348ae953ba7f0f76e44bdad99233e9e8a9b5e85d))

## [1.5.2](https://github.com/rezaridwansyahh/ai-ats/compare/v1.5.1...v1.5.2) (2026-12-04)

### Bug Fixes

* **reminder:** remove leftover duplicate declarations ([0b73fbb](https://github.com/rezaridwansyahh/ai-ats/commit/0b73fbb878ae29b2be045f51684a54093a697993))

## [1.5.1](https://github.com/rezaridwansyahh/ai-ats/compare/v1.5.0...v1.5.1) (2026-12-04)

### Bug Fixes

* **reminder:** remove duplicate import ([a60d6fd](https://github.com/rezaridwansyahh/ai-ats/commit/a60d6fdfd40d1d75180e7f6891073c52138c2e23))

## [1.5.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.4.0...v1.5.0) (2026-12-04)

### Features

* **ai-screening:** add a Reject button to the Ready-stage workboard ([f674f9b](https://github.com/rezaridwansyahh/ai-ats/commit/f674f9b392024a3e9731b02218c1186747a813bd))
* **candidate-pipeline:** add bulk reject for the Screening & Matching stage ([c191c66](https://github.com/rezaridwansyahh/ai-ats/commit/c191c6687d6707de6685fea58afd05840a0547d3))
* **candidate-pipeline:** expose rejectBulk via HTTP ([f57ceba](https://github.com/rezaridwansyahh/ai-ats/commit/f57cebae686883eb0a73d7a9f5ae75dee9812ee8))
* **screening:** add a reject-bulk endpoint ([0b84f84](https://github.com/rezaridwansyahh/ai-ats/commit/0b84f849f6ad5767c0bf7fdb8c287571b175e4c6))

## [1.4.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.3.0...v1.4.0) (2026-12-04)

### Features

* **candidate-pipeline:** add bulk advance/reject for the Assessment stage ([20425fb](https://github.com/rezaridwansyahh/ai-ats/commit/20425fb2f1da9247750bd9b7798ed8ec977dde1f))

## [1.3.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.2.1...v1.3.0) (2026-12-03)

### Features

* add multi-app platform with per-company app grants ([5bb8cb3](https://github.com/rezaridwansyahh/ai-ats/commit/5bb8cb3f43bdc5c963d0359a67445aeb2fbfc7d0))
* **admin:** add changelog page for superadmin ([661aa40](https://github.com/rezaridwansyahh/ai-ats/commit/661aa403151266a2a775a9418b1873944456c0ea))
* show app version in the sidebar and login page ([0273c6a](https://github.com/rezaridwansyahh/ai-ats/commit/0273c6a8012ffd0934696f8dd1e4c57bf926d993))

### Bug Fixes

* **ci:** install ai_lab deps and health-check backend on deploy ([c76436d](https://github.com/rezaridwansyahh/ai-ats/commit/c76436dec5dfc1e8063e2f41b2104dd6ff3dbb69))
* **ci:** read migration DB URL from the env file the backend loads ([90f4674](https://github.com/rezaridwansyahh/ai-ats/commit/90f46742a047d2f5de1ef832126048f38ea1a6d6))

## [1.2.1](https://github.com/rezaridwansyahh/ai-ats/compare/v1.2.0...v1.2.1) (2026-12-01)

### Bug Fixes

* **ci:** install ai_lab deps and health-check backend on deploy ([f3c62b6](https://github.com/rezaridwansyahh/ai-ats/commit/f3c62b66acafcdee7f24fdf5b0cea4ebda570a76))

## [1.2.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.1.1...v1.2.0) (2026-11-29)

### Features

* **admin:** add changelog page for superadmin ([ab98c8e](https://github.com/rezaridwansyahh/ai-ats/commit/ab98c8eac8a1b316d3e27708cb5f7c767334e5cd))

## [1.1.1](https://github.com/rezaridwansyahh/ai-ats/compare/v1.1.0...v1.1.1) (2026-11-29)

### Bug Fixes

* **ci:** read migration DB URL from the env file the backend loads ([8193ec5](https://github.com/rezaridwansyahh/ai-ats/commit/8193ec5096dff885c121038c3f6a75670264ef1f))

## [1.1.0](https://github.com/rezaridwansyahh/ai-ats/compare/v1.0.0...v1.1.0) (2026-11-29)

### Features

* add multi-app platform with per-company app grants ([2407f35](https://github.com/rezaridwansyahh/ai-ats/commit/2407f35a923dba2854910f39697f9a60bb047fbd))
* show app version in the sidebar and login page ([4078401](https://github.com/rezaridwansyahh/ai-ats/commit/40784017c8a364720650401ddf7dd7110c9b82bc))
