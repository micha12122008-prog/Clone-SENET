//A subset of user fields from GET /users (the backend also returns balance, role, etc. — but the admin panel doesn't need these here)
export interface Client {
    id: string;
    username: string;
    phone: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
}

//Week 7: the client card of the admin. GET /users and GET /users/:id return the user without passwordHash, so the balance is there too.
export interface ClientProfile extends Client {
    balance: number;//Prisma Decimal comes as a string, the mapper turns it into a number
    totalPlayTimeMinutes: number;
    createdAt: string;
}

export interface ClientsPage {
    items: ClientProfile[];
    total: number;
    page: number;
    limit: number;
}
