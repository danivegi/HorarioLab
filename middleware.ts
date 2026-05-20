import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const rol = req.nextauth.token?.rol;

    // Si es EMPLEADO e intenta acceder a rutas de admin → redirigir a su horario
    if (pathname.startsWith("/dashboard") && rol === "EMPLEADO") {
      return NextResponse.redirect(new URL("/mi-horario", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: ["/dashboard/:path*", "/mi-horario/:path*"],
};