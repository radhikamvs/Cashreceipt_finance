sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/Dialog",
    "sap/m/DialogType",
    "sap/m/Button",
    "sap/m/ButtonType",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/TextArea",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/ValueState",
    "../model/formatter"
],
    /**
     * @param {typeof sap.ui.core.mvc.Controller} Controller
     */
    function (BaseController, JSONModel, MessageBox, Dialog, DialogType, Button, ButtonType, Label, Text, TextArea, Filter, FilterOperator, ValueState, formatter) {
        "use strict";
        var oItems;
        return BaseController.extend("bcbsmn.com.cashreceiptfinance.controller.Workingcash", {
            formatter: formatter,
            onInit: function () {

                /** for time inerval tied to locking mechanism */
                this.bExtendTO = false;
                var that = this;
                window.onhashchange = function () {
                    if (!window.innerDocClick) {
                        if (that.bExtendTO) {
                            that.bExtendTO = false;
                            that._resetLock();
                        }
                    }
                }

                /** Working Cash model */
                this.workingCashModel = new sap.ui.model.json.JSONModel();
                this.getView().setModel(this.workingCashModel, "workingCashModel");

                /** Attachment Model */
                this.attachModel = new sap.ui.model.json.JSONModel();
                this.getView().setModel(this.attachModel, "attachModel");

                this.getRouter().getRoute("RouteWorkingCash").attachPatternMatched(this._onObjectMatched, this);
            },
            onBack: function () {
                var that = this;
                // Check if Edit mode is enabled
                var editMode = this.getView().byId("btnReverse").getProperty("visible");
                if (editMode === true) {
                    // confirmation popup                  
                    if (!this.oBackDialog) {
                        this.oBackDialog = new Dialog({
                            type: DialogType.Message,
                            title: "Confirm",
                            content: new Text({ text: "Changes will be lost. Do you want to Exit ?" }),
                            beginButton: new Button({
                                text: "Yes",
                                press: function () {

                                    // Close the dialog back
                                    that.oBackDialog.close();

                                    // Reset Lock
                                    that.bExtendTO = false;
                                    that._resetLock();

                                    // Navigate back to Dashboard view
                                    that._navigateToDashboard();

                                }.bind(this)
                            }),
                            endButton: new Button({
                                text: "No",
                                press: function () {
                                    that.oBackDialog.close();

                                }.bind(this)
                            }),

                        });
                    }
                    this.oBackDialog.open();

                } else {
                    this._navigateToDashboard();
                }
            },
            onViewComments: function (oEvent) {
                // get the row index
                this.itemIndex = oEvent.getSource().getParent().getIndex();

                // get data
                this.aData = this.getView().getModel("workingCashModel").getProperty("/GetReceiptDetails");

                if (!this.oCommentsDialog) {
                    this.oCommentsDialog = new Dialog({
                        type: DialogType.Message,
                        title: "Comments",
                        content: [
                            new Label({
                                text: "Enter Comments",
                                labelFor: "newNotes"
                            }),
                            new TextArea("newNotes", {
                                width: '100%',
                                rows: 5,
                                value: this.aData.results[this.itemIndex].newNotes,
                                enabled: this.aData.results[this.itemIndex].Enabled
                                ,
                                liveChange: function (oEvent1) {
                                    var sText = oEvent1.getParameter("value");
                                    this.oCommentsDialog.getBeginButton().setEnabled(sText.length > 0);
                                }.bind(this)
                            }),
                            new Label({
                                text: "Additional Comments",
                                labelFor: "historyNotes"
                            }),
                            new TextArea("historyNotes", {
                                width: '100%',
                                rows: 5,
                                value: this.aData.results[this.itemIndex].Notes,
                                enabled: false
                            })
                        ],
                        beginButton: new Button("btnok", {
                            type: ButtonType.Emphasized,
                            text: "Ok",
                            enabled: false,
                            press: function () {
                                var sText = sap.ui.getCore().byId("newNotes").getValue();
                                this.aData.results[this.itemIndex].newNotes = sText;
                                this.getView().getModel("workingCashModel").setProperty("/GetReceiptDetails", this.aData);
                                sap.ui.getCore().byId("btnok").setEnabled(false);
                                this.oCommentsDialog.close();
                            }.bind(this)
                        })
                        ,
                        endButton: new Button({
                            text: "Cancel",
                            press: function () {
                                sap.ui.getCore().byId("btnok").setEnabled(false);
                                this.oCommentsDialog.close();
                            }.bind(this)
                        })
                    });
                } else {
                    sap.ui.getCore().byId("newNotes").setValue(this.aData.results[this.itemIndex].newNotes);
                    sap.ui.getCore().byId("newNotes").setEnabled(this.aData.results[this.itemIndex].Enabled);
                    sap.ui.getCore().byId("historyNotes").setValue(this.aData.results[this.itemIndex].Notes);
                }
                this.oCommentsDialog.open();
            },
            onUnlockItems: function (oEvent) {

                const ipItems = [];
                var hasIPitems; var hasCOitems = 0; var reversalAmount = 0.00;

                // get selected rows           
                var selectedItems = this.getView().byId("detailstable").getSelectedIndices();
                if (selectedItems.length > 0) {

                    // get item data 
                    var aData = this.getView().getModel("workingCashModel").getProperty("/GetReceiptDetails");

                    // total items in CRN in table
                    var totalRows = aData.results.length;

                    for (var i = 0; i < selectedItems.length; i++) {
                        // re-open items in 'Completed' status
                        if ((aData.results[selectedItems[i]].Status === 'CO' ||
                            aData.results[selectedItems[i]].Status === 'RV') &&
                            (aData.results[selectedItems[i]].Task != '08')) {
                            hasCOitems = hasCOitems + 1;
                            reversalAmount += parseFloat(aData.results[selectedItems[i]].Assignedamt);

                            if (aData.results[selectedItems[i]].Status === 'CO') {
                                aData.results[selectedItems[i]].Task = '05';
                                aData.results[selectedItems[i]].Asgngroup = 'ORCGRN';
                                aData.results[selectedItems[i]].newNotes = 'Re-opened by Finance';
                                aData.results[selectedItems[i]].Enabled = true;
                                aData.results[selectedItems[i]].Status = 'RV';
                            }
                        }
                        else {
                            hasIPitems = true;
                            // collect index of 'In progress' items
                            ipItems.push(selectedItems[i]);
                        }
                    }

                    // bind changes to json model
                    this.getView().getModel("workingCashModel").setProperty("/GetReceiptDetails", aData);

                    // message to show no.of rows selected
                    let oSelRowsMsg = hasCOitems + " of " + totalRows + " rows marked for reversal.\n";
                    let oSelAmountMsg = "Total amount reversed will be $ " + parseFloat(reversalAmount).toFixed(2) + "\n";

                    // Information message for In progress items
                    if (hasIPitems === true) {
                        // uncheck items that are ineligible for re-open/reversal
                        for (var i = 0; i < ipItems.length; i++) {
                            this.getView().byId("detailstable").removeSelectionInterval(ipItems[i], ipItems[i]);
                        }

                        this._showMessage("Information", "Selected rows with open cash pieces or reversed items are removed from selection.\n\n" + oSelRowsMsg + oSelAmountMsg, MessageBox.Icon.Information, ValueState.Information);

                    } else {
                        this._showMessage("Information", oSelRowsMsg, MessageBox.Icon.Information, ValueState.Information);
                    }

                } else {

                    this._showMessage("Error", "Select atleast one row to unlock.", MessageBox.Icon.Error, ValueState.Error);
                }
            },
            onRowSelectionChange: function (oEvent) {
                // get all selected Indices
                var selectedItems = this.getView().byId("detailstable").getSelectedIndices();

                if (selectedItems.length > 0) {
                    // get index of a particular row that was checked/unchecked
                    var aIndices = oEvent.getParameter('rowIndices');

                    // check if the row is unchecked
                    const found = selectedItems.some(r => aIndices.includes(r));
                    if (found == false) {
                        // if unchecked reset the status and restore row data to previous state ( undo changes )
                        var aData = this.getView().getModel("workingCashModel").getProperty("/GetReceiptDetails/");
                        if (aData.results[aIndices[0]].Status === 'RV') {
                            aData.results[aIndices[0]].Status = JSON.parse(oItems[aIndices[0]].Status);
                            aData.results[aIndices[0]].Task = JSON.parse(oItems[aIndices[0]].Task);
                            aData.results[aIndices[0]].Asgngroup = JSON.parse(oItems[aIndices[0]].Asgngroup);
                            aData.results[aIndices[0]].newNotes = JSON.parse(oItems[aIndices[0]].newNotes);
                            aData.results[aIndices[0]].Enabled = false;
                            this.getView().getModel("workingCashModel").setProperty("/GetReceiptDetails", aData);
                        }
                    }
                } else {
                    // for unselect all
                    aData = JSON.parse(oItems);
                    this.getView().getModel("workingCashModel").setProperty("/GetReceiptDetails/results", aData);
                }
            },
            onEdit: function (oEvent) {
                this._lockCrn();
            },
            onReverse: function (oEvent) {
                var oReversalData = new JSONModel([]);
                oReversalData = this._validateItems();
                if (oReversalData) {
                    if (oReversalData.TotalReversalAmount > 0) {
                        this._submitChangesForReversal(oReversalData);
                    }
                }
            },
            _onObjectMatched: function (oEvent) {
                /** clear details table model */
                this.workingCashModel.setData(null);

                // set Working Cash section as default section
                this.byId("ObjectPageLayout").setSelectedSection(this.byId("opsWorkingcash"));

                // get crn
                var sObjectId = oEvent.getParameter("arguments").Crn;
                this.getModel().metadataLoaded().then(function () {
                    var sObjectPath = this.getModel().createKey("CrnRequestSet", {
                        Crn: sObjectId,
                        Srno: '000'
                    });
                    this._bindView("/" + sObjectPath);
                }.bind(this));
            },
            _bindView: function (sObjectPath) {
                this.hideBusyIndicator();
                var that = this;

                var sNavigationPath = sObjectPath;
                this.getModel().read(sNavigationPath, {
                    urlParameters: {
                        "$expand": "GetReceiptDetails"
                    },
                    success: function (oData) {
                        /** set data for working cash model */
                        that.workingCashModel.setData(oData);

                        // reset table selection
                        that.getView().byId("detailstable").clearSelection(true);

                        /** disable toolbar buttons for reversal */
                        that.getView().byId("btnReverse").setProperty("visible", false);
                        that.getView().byId("btnUnlock").setProperty("visible", false);
                        that.getView().byId("detailstable").setProperty("selectionMode", "Single");

                        var aItems = that.workingCashModel.getData().GetReceiptDetails.results;
                        if (aItems.length > 0) {
                            // enable edit button if atleast one line item 
                            that.getView().byId("btnEdit").setProperty("visible", true);
                            for (var i = 0; i < aItems.length; i++) {
                                aItems[i].Enabled = false;
                                that.getView().getModel("workingCashModel").setProperty("/GetReceiptDetails/results", aItems);
                            }
                        } else {
                            // disable edit button if reecipt details section is empty
                            that.getView().byId("btnEdit").setProperty("visible", false);
                        }
                        /** save a temperory copy of data in the receipt details section 
                            this will be used when you want to undo your changes */
                        oItems = JSON.stringify(aItems);

                        /** set attachments model */
                        that._setAttachmentModel();
                    }
                });
            },
            _setAttachmentModel: function () {
                var oCrn = this.getView().byId("fcrn").getValue();
                this.getOwnerComponent().getModel().read("/AttachmentsSet", {
                    filters: [new Filter("Crn", FilterOperator.EQ, oCrn)],
                    success: function (oData) {
                        var json = new JSONModel([]);
                        json.items = [];
                        for (var i = 0; i < oData.results.length; i++) {
                            var item = {
                                Crn: oData.results[i].Crn,
                                AttachmentNo: oData.results[i].AttachmentNo,
                                UploadedBy: oData.results[i].UploadedBy,
                                IsRemovable: false, //oData.results[i].IsRemovable,
                                FileName: oData.results[i].FileName,
                                FileType: oData.results[i].FileType,
                                FileSize: oData.results[i].FileSize,
                                FileContent: oData.results[i].FileContent
                            };
                            json.items.push(item);
                        }
                        this.attachModel.setData(json);
                    }.bind(this),
                    error: function (oError) {
                        sap.m.MessageToast.show("Error occured reading data");
                    }
                });
            },
            _validateItems: function () {
                var oReversalData = new JSONModel([]);
                oReversalData.TotalReversalAmount = 0.00;
                oReversalData.Items = [];

                // collect data from selected rows                   
                var aData = this.getView().getModel("workingCashModel").getProperty("/GetReceiptDetails");
                var selectedItems = this.getView().byId("detailstable").getSelectedIndices();
                if (selectedItems.length > 0) {
                    for (var i = 0; i < selectedItems.length; i++) {
                        // select items only if they are marked for reversal
                        if (aData.results[selectedItems[i]].Status === 'RV') {
                            oReversalData.TotalReversalAmount += parseFloat(aData.results[selectedItems[i]].Assignedamt);
                            oReversalData.Items.push(aData.results[selectedItems[i]]);
                        } else {
                            oReversalData.TotalReversalAmount = 0.00;
                            let rowNo = i + 1;
                            let oMessage = "One or more rows are not marked for reversal. \nClick the 'Unlock' button to unlock and mark for reversal.";
                            this._showMessage("Error", oMessage, MessageBox.Icon.Error, ValueState.Error);
                            return oReversalData;
                        }
                    }
                    return oReversalData;
                } else {
                    let oMessage = "There are no items marked for reversal.\n Select atleast one row and click the 'Unlock' button to mark for reversal.";
                    this._showMessage("Error", oMessage, MessageBox.Icon.Error, ValueState.Error);
                }
            },
            _submitChangesForReversal: function (oReversalData) {
                var that = this;
                var oMessage = "Total rows marked for Reversal - " + oReversalData.Items.length + "\n";
                oMessage = oMessage + "Total reversal amount - " + oReversalData.TotalReversalAmount.toFixed(2);
                oMessage = oMessage + "\n\n Are you sure you want to submit your changes?";
                this.oMessage = oMessage;
                this.oReversalData = oReversalData;

                //  if (!this.oApproveDialog) {
                this.oApproveDialog = new Dialog({
                    type: DialogType.Message,
                    title: "Confirm",
                    draggable: true,
                    content: new Text({
                        text: this.oMessage
                    }),

                    beginButton: new Button({

                        text: "Yes",
                        press: function () {
                            this.oApproveDialog.close();

                            var oCrnData = {}; var child = [];
                            oCrnData.Crn = this.getView().byId("fcrn").getValue();
                            oCrnData.Statusdesc = 'RV';
                            oCrnData.Balanceamt = that.oReversalData.TotalReversalAmount.toFixed(2);
                            for (var i = 0; i < that.oReversalData.Items.length; i++) {
                                /** check if marked for Reversal, Status */
                                if (oReversalData.Items[i].Status === 'RV') {
                                    child.push({
                                        Crn: oCrnData.Crn,
                                        Itemno: that.oReversalData.Items[i].Itemno,
                                        Assignedamt: parseFloat(that.oReversalData.Items[i].Assignedamt).toFixed(2),
                                        Asgngroup: that.oReversalData.Items[i].Asgngroup,
                                        Notes: that.oReversalData.Items[i].newNotes,
                                        Task: that.oReversalData.Items[i].Task,
                                    });
                                }
                            }
                            oCrnData.GetReceiptDetails = child;

                            /* open the busy dialog */
                            that.oBusyDialog = new sap.m.BusyDialog();
                            that.oBusyDialog.setText("Request is being updated.....");
                            that.oBusyDialog.open();

                            var oModel = this.getView().getModel();
                            oModel.create("/CrnRequestSet", oCrnData, {
                                success: function (oData, oResponse) {
                                    that.oBusyDialog.close();
                                    MessageBox.information("Request has been updated successfully.", {
                                        icon: sap.m.MessageBox.Icon.SUCCESS,
                                        actions: [MessageBox.Action.OK],
                                        onClose: function () {

                                            // Reset Lock
                                            that.bExtendTO = false;
                                            that._resetLock();

                                            // Navigate back to Dashboard view
                                            that._navigateToDashboard();
                                        }
                                    });
                                },
                                error: function (oResponse) {
                                    that.oBusyDialog.close();
                                    //   that.oApproveDialog.close();
                                    var errorObj1 = JSON.parse(oResponse.responseText);
                                    sap.m.MessageBox.show(
                                        errorObj1.error.message.value,
                                        sap.m.MessageBox.Icon.ERROR,
                                        "Error"
                                    );
                                }
                            });
                        }.bind(this)
                    }),
                    endButton: new Button({
                        text: "No",
                        press: function () {
                            this.oApproveDialog.close();

                        }.bind(this)
                    })
                });
                //   }

                this.oApproveDialog.open();
            },
            _showMessage: function (oTitle, oMessage, oIcon, oValueState) {
                this.oMessageDialog = new Dialog({
                    type: DialogType.Message,
                    draggable: true,
                    title: oTitle,
                    state: oValueState,
                    content: new Text({ text: oMessage }),
                    beginButton: new Button({
                        type: ButtonType.Emphasized,
                        text: "OK",
                        press: function () {
                            this.oMessageDialog.close();
                        }.bind(this)
                    })
                });
                this.oMessageDialog.open();
            },
            _lockCrn: function () {
                this.Crn = this.getView().byId("fcrn").getValue();
                var oModel = this.getView().getModel();
                oModel.callFunction("/SetLock", {
                    method: 'POST',
                    urlParameters: {
                        Crn: this.Crn
                    },
                    success: this._enableEditMode.bind(this),
                    error: this._showLockedMessage.bind(this)
                });
            },
            _showLockedMessage: function (oError) {
                this.hideBusyIndicator();
                var that = this;
                var oErrObj = JSON.parse(oError.responseText);
                var oErrorDetails = oErrObj.error.innererror.errordetails;
                var oErrorMessage = oErrorDetails[0].message;
                sap.m.MessageBox.show(oErrorMessage, {
                    icon: sap.m.MessageBox.Icon.ERROR,
                    title: "User Lock",
                    actions: [sap.m.MessageBox.Action.OK],
                    onClose: function () { }

                });
            },
            _enableEditMode: function (oEvent) {
                var that = this;

                /** navigate to Receipt Details section as default section */
                this.byId("ObjectPageLayout").setSelectedSection(this.byId("opsReceiptdetails"));

                /** enable reversal buttons */
                this.getView().byId("btnEdit").setProperty("visible", false);
                this.getView().byId("btnReverse").setProperty("visible", true);
                this.getView().byId("btnUnlock").setProperty("visible", true);
                that.getView().byId("detailstable").setProperty("selectionMode", "MultiToggle");

                /** Set Interval Timer to extend the session time */
                this.bExtendTO = true;
                this.timeTrigger = new sap.ui.core.IntervalTrigger(120000);
                this.timeTrigger.addListener(function () {
                    that._extendSessionTime();
                });
            },
            _resetLock: function () {
                /** clear Timer */
                if (this.timeTrigger) {
                    this.timeTrigger.destroy();
                }
                /** Unlock the CRN by releasing the lock */
                var sCrn = this.getView().byId("fcrn").getValue();
                var oModel = this.getModel();
                oModel.callFunction("/ResetLock", {
                    method: 'POST',
                    urlParameters: {
                        Crn: sCrn
                    },
                    error: function (oError) {

                    }
                });
            },
            _extendSessionTime: function () {
                var that = this;
                if (that.bExtendTO) {
                    var oModel = this.getView().getModel();
                    oModel.callFunction("/ExtendSession", {
                        method: 'POST',
                        success: function (oData, oResponse) {
                            that.bExtendTO = true;
                        },
                        error: function () {
                            that.bExtendTO = false;
                        }
                    });
                }
            },
            _navigateToDashboard: function () {

                /** clear table selection */
                this.getView().byId("detailstable").clearSelection(true);

                /** clear details table model */
                this.workingCashModel.setData(null);

                /** Navigate back to Dashboard view */
                this.getRouter().navTo("RouteDashboard");
            }
        });
    });