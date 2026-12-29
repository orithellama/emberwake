// The hosted lobby, one-time rename and saved avatar share these rules.
export const validName=name=>typeof name==='string'&&name.trim()===name&&/^[A-Za-z0-9 ._-]{2,20}$/.test(name)
