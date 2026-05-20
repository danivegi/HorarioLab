import "next-auth";

declare module "next-auth" {
  interface User {
    rol: string;
    empleadoId: number | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      rol: string;
      empleadoId: number | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    rol: string;
    empleadoId: number | null;
  }
}