import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import * as _ from 'lodash';
import { Pt4aService } from 'src/app/etl-api/pt4a-resource.service';
import { RoutesProviderService } from 'src/app/shared/dynamic-route/route-config-provider.service';
import { SessionStorageService } from 'src/app/utils/session-storage.service';

interface ReportParams {
  uuid: string;
}

@Component({
  selector: 'app-pt4a',
  templateUrl: './pt4a.component.html',
  styleUrls: ['./pt4a.component.css']
})
export class Pt4aComponent implements OnInit {
  public patient: any;
  public uuid: string;
  rowData: any[] = [];
  nextWeekRowData: any[] = [];
  laterRowData: any[] = [];
  private gridApis: any[] = [];

  columnDefs = [
    { headerName: 'NAME', field: 'name' },
    { headerName: 'IDENTIFIER', field: 'identifier' },
    { headerName: 'TCA', field: 'tca' },
    { headerName: 'DRUG', field: 'drug' },
    { headerName: 'STRENGTH', field: 'strength' },
    { headerName: 'DAILY DOSE', field: 'dailyDose' }
  ];

  constructor(
    private routesProviderService: RoutesProviderService,
    private sessionStorageService: SessionStorageService,
    private pt4aService: Pt4aService,
    public router: Router
  ) {}
  ngOnInit() {
    this.fetchUser();
  }

  onGridReady(params: any) {
    this.registerGridApi(params && params.api);
    this.sizeColumns(params && params.api);
  }

  onFirstDataRendered(params: any) {
    this.sizeColumns(params && params.api);
  }

  onGridSizeChanged(params: any) {
    this.sizeColumns(params && params.api);
  }

  public get getReportParams(): ReportParams {
    return {
      uuid: this.uuid
    };
  }

  public fetchUser() {
    const patient = this.sessionStorageService.getItem('user');
    this.patient = JSON.parse(patient);
    this.uuid = this.patient.uuid;

    const reportParams = this.getReportParams;

    this.pt4aService.getPeerPatients(reportParams).subscribe(
      (result: any) => {
        this.rowData = result;
        this.nextWeekRowData = this.getPatientsWithTcaInNextWeek(result);
        this.laterRowData = this.getPatientsOutsideNextWeek(result);
        this.resizeAllGrids();
      },
      (error: any) => {}
    );
  }

  private getPatientsWithTcaInNextWeek(patients: any[]): any[] {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    nextWeek.setHours(23, 59, 59, 999);

    return (patients || []).filter((patient: any) => {
      const tcaDate = this.parseTcaDate(patient && patient.tca);
      return tcaDate && tcaDate >= today && tcaDate <= nextWeek;
    });
  }

  private getPatientsOutsideNextWeek(patients: any[]): any[] {
    const nextWeekPatients = this.getPatientsWithTcaInNextWeek(patients);
    const nextWeekPatientUuids = new Set(
      nextWeekPatients.map((patient: any) => patient.patient_uuid)
    );

    return (patients || []).filter(
      (patient: any) => !nextWeekPatientUuids.has(patient.patient_uuid)
    );
  }

  private parseTcaDate(tca: string): Date | null {
    if (!tca) {
      return null;
    }

    const sanitizedTca = tca.toString().replace(/'/g, '').trim();
    const parsedDate = new Date(sanitizedTca);

    if (isNaN(parsedDate.getTime())) {
      return null;
    }

    parsedDate.setHours(0, 0, 0, 0);
    return parsedDate;
  }

  startVisit(event: any) {
    const dashboardRoutesConfig: any = this.routesProviderService
      .patientDashboardConfig;
    const route: any = _.find(
      dashboardRoutesConfig.programs,
      (_r: any) => _r['programUuid'] === 'fd7e9fc1-690d-4179-b630-1d292beb2006'
    );
    const _route =
      '/patient-dashboard/patient/' +
      event.data.patient_uuid +
      '/' +
      route.alias +
      '/' +
      route.baseRoute +
      '/visit';
    this.router.navigate([_route], {});
  }

  private registerGridApi(api: any) {
    if (!api) {
      return;
    }

    const alreadyRegistered = this.gridApis.some((registeredApi: any) => registeredApi === api);
    if (!alreadyRegistered) {
      this.gridApis.push(api);
    }
  }

  private sizeColumns(api: any) {
    if (api && typeof api.sizeColumnsToFit === 'function') {
      setTimeout(() => api.sizeColumnsToFit(), 0);
    }
  }

  private resizeAllGrids() {
    this.gridApis.forEach((api: any) => this.sizeColumns(api));
  }
}
