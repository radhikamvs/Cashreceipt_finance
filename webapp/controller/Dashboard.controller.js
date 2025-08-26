sap.ui.define([
    "./BaseController",
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/ui/export/Spreadsheet",
    "sap/m/MessageToast",
    "sap/ui/export/library"
],
    /**
     * @param {typeof sap.ui.core.mvc.Controller} Controller
     */
    function (BaseController, Controller, MessageBox, Spreadsheet, MessageToast, exportLibrary) {
        "use strict";

        return BaseController.extend("bcbsmn.com.cashreceiptfinance.controller.Dashboard", {
            onInit: function () {
                // Model size
                var oModel = this.getOwnerComponent().getModel();
                oModel.setSizeLimit(99999);

                var oList = this.byId("table");
                this._oList = oList;
                this.oBusyDialog = new sap.m.BusyDialog();
                var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
                oRouter.getRoute("RouteDashboard").attachPatternMatched(this._onMasterMatched, this);
            },
            _onMasterMatched: function () {
                this.showBusyIndicator();
                this._updateListItemCount();
                this.hideBusyIndicator();
            },
            onDownload: function () {
                var EdmType = exportLibrary.EdmType;
                var oDataBinding = this.byId("table").getBinding("rows");
                var sServicePath = "/sap.app/dataSources/mainService/uri";
                var sServiceUrl = this.getOwnerComponent().getManifestEntry(sServicePath);

                var aCols = [
                    {
                        label: "CRN/VDCK",
                        property: "Crn",
                        width: 7,
                    },
                    {
                        label: "Days Aging",
                        property: "Daysaged",
                        type: EdmType.Number,
                        scale: 0,
                    },
                    {
                        label: "Check Number",
                        property: "Checknumber",

                    },
                    {
                        label: "Payee Id",
                        property: "Payeeid",
                    },
                    {
                        label: "Payee Name",
                        property: "Payeename",
                        width: 40,
                    },
                    {
                        label: "Claim Number",
                        property: "Claimnumber",
                    },
                    {
                        label: "BCBS Refund Check",
                        property: "Prn",
                    },
                    {
                        label: "Check Amount",
                        property: "Checkamount",
                        type: EdmType.Number,
                        scale: 2,
                        delimiter: true,
                    },
                    {
                        label: "Deposit Date",
                        property: "Depositdate",
                        type: EdmType.Date,
                    },
                    {
                        label: "CMS Close Date",
                        property: "Cmsclosedate",
                        type: EdmType.Date,
                    },
                    {
                        label: "Assigned Amount",
                        property: "Assignedamt",
                        type: EdmType.Number,
                        scale: 2,
                        delimiter: true,
                    },
                    {
                        label: "Remaining Balance",
                        property: "Balanceamt",
                        type: EdmType.Number,
                        scale: 2,
                        delimiter: true,
                    },
                    {
                        label: "Status",
                        property: "Statusdesc",
                        width: 20,
                    },
                    {
                        label: "Group",
                        property: "Groupdesc",
                        width: 20,
                    },
                    {
                        label: "Status Change Date",
                        property: "Aedat",
                        type: EdmType.Date,
                    },
                    {
                        label: "Changed By",
                        property: "Aenam",
                    }
                ];

                const currentdate = new Date();

                var oFilename = "Finance Dashboard_" +
                    ("0" + (currentdate.getMonth() + 1)).slice(-2) +
                    ("0" + currentdate.getDate()).slice(-2) +
                    currentdate.getFullYear() + "_" +
                    currentdate.getHours() +
                    currentdate.getMinutes() +
                    currentdate.getSeconds() + ".xlsx";

                var mSettings = {
                    workbook: {
                        columns: aCols,
                        context: { sheetName: "CRN Data" },
                    },
                    dataSource: {
                        type: "OData",
                        useBatch: false,
                        serviceUrl: sServiceUrl,
                        headers: oDataBinding.getModel().getHeaders(),
                        dataUrl: oDataBinding.getDownloadUrl(),
                        count: oDataBinding.getLength(),
                        sizeLimit: 100000,
                    },
                    fileName: oFilename,
                    worker: false,
                };
                var oSheet = new Spreadsheet(mSettings);
                oSheet
                    .build()
                    .then(function () {
                        MessageToast.show("Spreadsheet export has finished");
                    })
                    .finally(function () {
                        oSheet.destroy();
                    });

            },
            onSearch: function (oEvent) {
                this.oBusyDialog.open();
                var ToDate;

                var aCurrentFilterValues = this._getFilterValues();
                if (this.getView().byId("fcDate").mProperties.value !== "") {

                    var oTable = this.getView().byId("table");
                    oTable.bindRows({
                        path: "/CrnRequestSet", filters: aCurrentFilterValues,
                    });
                    oTable.getBinding("rows").refresh();
                    /** Clear all filters on table columns */
                    var aColumns = oTable.getColumns();
                    for (var i = 0; i < aColumns.length; i++) {
                        oTable.filter(aColumns[i], null);
                    }
                    this._updateListItemCount();
                    this.oBusyDialog.close();
                } else {
                    this.oBusyDialog.close();
                    // Error, enter date
                    MessageBox.show("Required field 'Date' is missing", {
                        icon: sap.m.MessageBox.Icon.ERROR,
                        title: "Error"
                    });
                }
            },
            onClear: function () {
                this.oBusyDialog.open();
                /** clear all filter bar fields */
                this.getView().byId("fcDate").setValue(null);
                this.getView().byId("fcHistory").setSelected(null);

                /** reload data without any filters */
                var aCurrentFilterValues = [];
                this._oList.bindRows({
                    path: "/CrnRequestSet", filters: aCurrentFilterValues
                });
                this._oList.getBinding("rows").refresh();

                /** Clear all filters on table columns */
                var aColumns = this._oList.getColumns();
                for (var i = 0; i < aColumns.length; i++) {
                    this._oList.filter(aColumns[i], null);
                }

                this._updateListItemCount();

                /** Close Busy Dialog */
                this.oBusyDialog.close();
            },
            onRefresh: function () {
                this.oBusyDialog.open();
                this._oList.getBinding("rows").refresh();
                this._updateListItemCount();
                this.oBusyDialog.close();
            },
            onClearFilters: function () {
                /** Clear all filters on table columns */
                var aColumns = this._oList.getColumns();
                for (var i = 0; i < aColumns.length; i++) {
                    this._oList.filter(aColumns[i], null);
                }
            },
            onDisplayCrn: function (oEvent) {
                this.showBusyIndicator();
                var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
                oRouter.navTo("RouteWorkingCash", {
                    Crn: oEvent.getSource().getText()
                });
            },
            _updateListItemCount: function () {
                var that = this;
                var oBinding = this.getView().byId("table").getBinding("rows");
                oBinding.attachChange(function (sReason) {
                    that.getView().byId("tTabHeader").setText("My Dashboard (" + oBinding.getLength() + ")");
                });
            },
            _getFilterValues: function () {
                var ToDate;
                var oDate = this.getView().byId("fcDate");
                var oHistory = this.getView().byId("fcHistory").getProperty("selected");
                var aCurrentFilterValues = [];

                if (oDate.mProperties.value !== "") {

                    const myArray = oDate.mProperties.value.split("-");
                    if (myArray[0].replace(/\s/g, '') === myArray[1].replace(/\s/g, '')) {
                        ToDate = oDate.mProperties.dateValue;
                    } else {
                        ToDate = oDate.mProperties.secondDateValue;
                    }
                    aCurrentFilterValues.push(new sap.ui.model.Filter("Aedat", "BT", oDate.mProperties.dateValue,
                        ToDate));

                    if (oHistory === true) {
                        aCurrentFilterValues.push(new sap.ui.model.Filter("Srno", "EQ", "X"));
                    }
                }
                return aCurrentFilterValues;
            }
        });
    });
