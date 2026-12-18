import { exitOnError, startDataService } from "@rollwise/service-kit";

exitOnError(startDataService("rooms"));
