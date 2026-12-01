// Se ejecuta una vez al arrancar el servidor: aplica migraciones y crea las cuentas.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { boot } = await import("./src/server/boot");
    await boot();
  }
}
