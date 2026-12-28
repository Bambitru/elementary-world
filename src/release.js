// Номер выпуска и день сборки. Их подставляет build.mjs, в проверках без сборки их нет
export const RELEASE = typeof __RELEASE__ === 'undefined' ? 'из исходников' : __RELEASE__; // eslint-disable-line no-undef
