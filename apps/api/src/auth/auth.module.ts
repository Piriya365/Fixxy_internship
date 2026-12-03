import { Global, Module } from "@nestjs/common";
import { ProfilesModule } from "../profiles/profiles.module.js";
import { FirebaseIdTokenVerifier, ID_TOKEN_VERIFIER } from "./token-verifier.js";

/** Provides the ID token verifier (and re-exports profiles) for the global guards that AppModule registers, in order. */
@Global()
@Module({
  imports: [ProfilesModule],
  providers: [{ provide: ID_TOKEN_VERIFIER, useClass: FirebaseIdTokenVerifier }],
  exports: [ID_TOKEN_VERIFIER, ProfilesModule],
})
export class AuthModule {}
