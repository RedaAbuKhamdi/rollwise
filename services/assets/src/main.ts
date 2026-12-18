import { exitOnError, startDataService } from "@rollwise/service-kit";

exitOnError(startDataService("assets"));
