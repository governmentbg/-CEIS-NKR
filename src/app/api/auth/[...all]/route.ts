import { authenticationService } from "@/building-blocks/infrastructure/authentication";

export async function GET(request: Request) {
    return authenticationService.handleAuthenticationRequest(request);
}

export async function POST(request: Request) {
    return authenticationService.handleAuthenticationRequest(request);
}
