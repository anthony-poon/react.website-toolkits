import { Add } from "@mui/icons-material";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeOutlinedIcon from "@mui/icons-material/RemoveRedEyeOutlined";
import { Box, Card, Stack, Tooltip, Typography } from "@mui/material";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { alpha, styled } from "@mui/material/styles";
import { DataGrid, GridPagination, GridToolbar, useGridApiRef } from "@mui/x-data-grid";
import _ from "lodash";
import PropTypes from "prop-types";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { DefaultTableCell } from "./CRUDTableCell";
import { ActionBar } from "./components/ActionBar";

const CustomToolbar = ({ disableToolbar }, props) => {
  return (
    <Box display="flex" justifyContent={disableToolbar ? "flex-end" : "space-between"} alignItems="center" gap={1} width="100%">
      <GridPagination {...props} />
      {!disableToolbar && <GridToolbar />}
    </Box>
  );
};

const NoRowsOverlay = () => {
  const { t } = useTranslation();
  return (
    <Stack height="100%" alignItems="center" justifyContent="center">
      <Typography variant="h6" style={{ fontSize: "1.5rem", fontWeight: "bold" }}>
        {t("no.data.available")}
      </Typography>
    </Stack>
  );
};

const StyledMenu = styled((props) => (
  <Menu
    anchorOrigin={{
      vertical: "bottom",
      horizontal: "right",
    }}
    transformOrigin={{
      vertical: "top",
      horizontal: "right",
    }}
    {...props}
  />
))(({ theme }) => ({
  "& .MuiPaper-root": {
    borderRadius: 6,
    marginTop: theme.spacing(1),
    minWidth: 180,
    color: theme.palette.mode === "light" ? "rgb(55, 65, 81)" : theme.palette.grey[300],
    boxShadow: "none",
    border: "none",
    "& .MuiMenuItem-root": {
      "& .MuiSvgIcon-root": {
        fontSize: 18,
        color: theme.palette.text.secondary,
        marginRight: theme.spacing(1.5),
      },
      "&:active": {
        backgroundColor: alpha(theme.palette.primary.main, theme.palette.action.selectedOpacity),
      },
    },
  },
}));

const WIDTH_MAPPING = {
  xsmall: 50,
  small: 80,
  medium: 100,
  large: 150,
  xlarge: 200,
  xxlarge: 300,
};

// Opt-in DataGrid features; a module constant keeps the reference stable across renders.
const COLUMN_GROUPING_FEATURES = { columnGrouping: true };

// Keeps the pagination and the Columns button in view when most columns are hidden
const MIN_TOOLBAR_WIDTH = 600;

// Sum of all column widths so the table (and its right-aligned toolbar) can size to
// its content rather than the viewport. Returns null when any column flexes — then the
// grid must fill its container and the content width is indeterminate.
const getContentWidth = (columns, visibilityModel = {}) => {
  const visible = columns.filter((col) => visibilityModel[col.field] !== false);
  if (visible.some((col) => col.flex)) {
    return null;
  }
  return visible.reduce((sum, col) => sum + Math.max(col.width ?? 100, col.minWidth ?? 0), 0);
};

const getColDef = (props) => {
  const columns = props.schema?.map((schema) => {
    const Component = schema.component ? schema.component : DefaultTableCell;
    const def = {
      sortingOrder: ["desc", "asc"],
      field: schema.key,
      headerName: schema.label,
      sortable: schema.sortable,
      disableColumnMenu: schema.disableColumnMenu,
      renderCell: ({ value }) => {
        const ttValue = typeof schema.tooltip === "function" ? schema.tooltip(value) : schema.tooltip;
        if (!ttValue) {
          return (
            <Box sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <Component value={value} />
            </Box>
          )
        }
        return (
          <Tooltip title={typeof ttValue === "boolean" ? value : ttValue} disableInteractive enterDelay={500}>
            <Box sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <Component value={value} />
            </Box>
          </Tooltip>
        )
      },
      width: schema.size === "flex" ? undefined : schema.width || WIDTH_MAPPING[schema.size] || 50,
      flex: schema.size === "flex" ? 1 : undefined,
      minWidth: 50,
    };

    if (schema.headerLabel) {
      def.renderHeader = () => <div className="MuiDataGrid-columnHeaderTitle">{schema.headerLabel}</div>;
    }
    if (schema.headerClassName) {
      def.headerClassName = schema.headerClassName;
    }
    if (schema.cellClassName) {
      def.cellClassName = schema.cellClassName;
    }
    if (schema.comparator) {
      def.sortComparator = schema.comparator;
    }
    return def;
  });
  const buttons = [];
  if (props.onUpdate) {
    buttons.push({ icon: EditIcon, onClick: props.onUpdate });
  }
  if (props.onDelete) {
    buttons.push({ icon: DeleteIcon, onClick: props.onDelete });
  }
  if (props.onView) {
    buttons.push({ icon: RemoveRedEyeOutlinedIcon, onClick: props.onView });
  }

  if (!_.isEmpty(props.actionOptions.buttons)) {
    props.actionOptions.buttons.forEach((button) => {
      buttons.push(button);
    });
  }
  if (!_.isEmpty(buttons)) {
    const minWidth = buttons.reduce((acc, button) => {
      return acc + (button.text ? 100 : 45);
    }, 0);
    columns?.push({
      minWidth,
      field: "_action1",
      headerName: props.actionOptions.label || "",
      sortable: false,
      disableColumnMenu: true,
      disableExport: true,
      renderCell: (item) => {
        return <RowActionButtons buttons={buttons} row={item.row} />;
      },
    });
  }
  if (!_.isEmpty(props.actionOptions.dropdowns)) {
    columns?.push({
      minWidth: 300,
      field: "_action2",
      headerName: props.actionOptions.label || "",
      sortable: false,
      disableColumnMenu: true,
      disableExport: true,
      renderCell: (item) => {
        return <CustomizedMenus item={item} actionOptions={props.actionOptions} />;
      },
    });
  }
  return !_.isEmpty(columns) ? columns : [];
};

const RowActionButtons = ({ buttons, row }) => {
  return (
    <Box display={"flex"}>
      {buttons.map(({ onClick, isDisplayed, isHidden, isDisabled, ...rest }, index) => {
        const display =
          isDisplayed === undefined || (typeof isDisplayed === "function" ? isDisplayed(row) : isDisplayed);
        if (!display) {
          return null;
        }
        const hidden = typeof isHidden === "function" ? isHidden(row) : isHidden;
        const disabled = typeof isDisabled === "function" ? isDisabled(row) : isDisabled;
        return (
          <span key={index} style={{ visibility: hidden ? "hidden" : undefined }}>
            <RowActionButton isDisabled={disabled} onClick={!hidden && onClick ? () => onClick(row) : null} {...rest} />
          </span>
        );
      })}
    </Box>
  );
};

const RowActionButton = ({ text, icon, onClick, tooltips, isDisabled, color }) => {
  const Icon = icon;
  let content;
  if (icon && text) {
    content = <><Icon sx={{ fontSize: "1.5em", verticalAlign: "middle", mr: 0.5 }} color={color} />{text}</>;
  } else if (icon) {
    content = <Icon fontSize="inherit" color={color} />;
  } else {
    content = <>{text}</>;
  }
  if (tooltips) {
    content = (
      <Tooltip id="button-report" title={tooltips}>
        {content}
      </Tooltip>
    );
  }
  const ButtonWrapper = text ? Button : IconButton;
  return (
    <Box mr={2}>
      <ButtonWrapper size={"small"} onClick={onClick} disabled={isDisabled} color={color}>
        {content}
      </ButtonWrapper>
    </Box>
  );
};

const getActionBarOptions = (props) => {
  const rtn = [];
  if (props.onCreate) {
    rtn.push({
      display: "Add",
      value: "create",
      icon: <Add color={"primary"} />,
      onClick: props.onCreate,
    });
  }
  if (!_.isEmpty(props.actionOptions.toolbars)) {
    props.actionOptions.toolbars.forEach(({ display, onClick, color, isDisabled, icon }) => {
      rtn.push({
        display: display,
        color,
        onClick,
        isDisabled,
        icon,
      });
    });
  }
  return rtn;
};

const useOnMount = (props) => {
  const ref = useGridApiRef();
  useEffect(() => {
    ref.current?.setPageSize(props.countPerPage);
  }, [ref, props.countPerPage]);

  return { ref };
};

const CustomizedMenus = (props) => {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const isOpened = Boolean(anchorEl);
  const handleMenuClick = (event) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };
  return (
    <div>
      <Button variant="contained" disableElevation onClick={handleMenuClick}>
        Options
      </Button>
      <StyledMenu anchorEl={anchorEl} open={isOpened} onClose={handleClose}>
        {props.actionOptions?.dropdowns.map((button, idx) => (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              if (button.onClick) {
                button.onClick(props.item);
              }
            }}
            disableRipple
            key={idx}
            disabled={button.isDisabled}>
            {button.display}
          </MenuItem>
        ))}
      </StyledMenu>
    </div>
  );
};

export const DefaultCRUDTable = ({ sortModel = [{ field: "id", sort: "asc" }], ...props }) => {
  const { ref } = useOnMount(props);
  const columns = getColDef(props);
  // Hidden columns stay in the grid (sorting by them still works) — only used when the caller passes a model.
  const [visibilityModel, setVisibilityModel] = useState(props.columnVisibilityModel ?? {});
  useEffect(() => {
    if (props.columnVisibilityModel) {
      setVisibilityModel(props.columnVisibilityModel);
    }
  }, [props.columnVisibilityModel]);
  const columnsWidth = getContentWidth(columns, visibilityModel);
  const contentWidth =
    columnsWidth != null && props.columnVisibilityModel ? Math.max(columnsWidth, MIN_TOOLBAR_WIDTH) : columnsWidth;
  // Card has px: 2 (16px each side) — add it so the grid's content box fits the columns exactly.
  const cardWidth = contentWidth != null ? contentWidth + 32 : "100%";
  return (
    <Box>
      <ActionBar options={getActionBarOptions(props)} />
      <Card
        sx={{
          // Cap the table at its content width (sum of columns) so the toolbar tracks the
          // last column's edge on narrow tables; width:100% keeps wide tables filling the
          // available area and scrolling internally — the page never scrolls horizontally.
          width: "100%",
          maxWidth: cardWidth,
          height: props.items.length > 0 ? props.height : 350,
          boxShadow: "none",
          borderRadius: "8px",
          pt: 0, px: 2, pb: 2,
          backgroundColor: "white",
          overflow: "hidden",
        }}>
        <DataGrid
          initialState={{
            sorting: { sortModel },
          }}
          apiRef={ref}
          columns={columns}
          rows={props.items}
          hideFooter
          pageSizeOptions={[props.countPerPage]}
          columnGroupingModel={props.columnGroupingModel}
          experimentalFeatures={props.columnGroupingModel ? COLUMN_GROUPING_FEATURES : undefined}
          columnVisibilityModel={props.columnVisibilityModel ? visibilityModel : undefined}
          onColumnVisibilityModelChange={props.columnVisibilityModel ? setVisibilityModel : undefined}
          slots={{
            toolbar: (toolbarProps) => <CustomToolbar {...toolbarProps} {...props} />,
            noRowsOverlay: props.noRowsOverlay || NoRowsOverlay,
          }}
          checkboxSelection={props.checkboxSelection}
          disableRowSelectionOnClick={props.disableRowSelectionOnClick}
          disableDensitySelector
          density="compact"
          sx={{
            // Set the grid background color to white
            backgroundColor: "white",
            border: "none",
            // Column headers with light gray background and bold text
            ".MuiDataGrid-columnHeaders": {
              color: "#333",
              borderBottom: "2px solid #eee",
            },
            ".MuiDataGrid-columnHeaderTitle": {
              fontWeight: "bold",
              borderBottom: "2px solid #eee",
            },
            // Cells with a light border and hover effect
            ".MuiDataGrid-cell": {
              color: "#555",
              "&:hover": {
                backgroundColor: "#f9f9f9",
              },
            },
            ".MuiDataGrid-row.Mui-selected": {
              backgroundColor: "#f9f9f9 !important",
            },
          }}
        />
      </Card>
    </Box>
  );
};

DefaultCRUDTable.defaultProps = {
  height: 800,
  items: [],
  schema: [],
  countPerPage: 20,
  actionOptions: {
    dropdowns: [],
    buttons: [],
    toolbars: [],
  },
  disableToolbar: false,
};

DefaultCRUDTable.propTypes = {
  height: PropTypes.number,
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  schema: PropTypes.arrayOf(
    PropTypes.shape({
      size: PropTypes.oneOf(["xsmall", "small", "medium", "large", "xlarge", "xxlarge", "flex"]).isRequired,
      label: PropTypes.string.isRequired,
      key: PropTypes.string.isRequired,
      sortable: PropTypes.bool,
      component: PropTypes.elementType,
      comparator: PropTypes.func,
      tooltip: PropTypes.oneOfType([PropTypes.string, PropTypes.func, PropTypes.bool]),
      // Exact width in px; overrides the `size` preset. Ignored when size is "flex".
      width: PropTypes.number,
      // Short text for the column header; `label` is still used in the CSV and the column picker.
      headerLabel: PropTypes.string,
      headerClassName: PropTypes.string,
      cellClassName: PropTypes.string,
    }),
  ).isRequired,
  // MUI DataGrid column groups, e.g. [{ groupId: "Mock", children: [{ field: "mockPassed" }] }]
  columnGroupingModel: PropTypes.arrayOf(PropTypes.object),
  // MUI DataGrid column visibility, e.g. { createDate: false }. Hidden columns can still be sorted by, but are left out of exports.
  // Pass a stable (memoised) object; the toolbar column picker still works on top of it.
  columnVisibilityModel: PropTypes.objectOf(PropTypes.bool),
  countPerPage: PropTypes.number,
  onCreate: PropTypes.func,
  onRead: PropTypes.func,
  onUpdate: PropTypes.func,
  onDelete: PropTypes.func,
  onView: PropTypes.func,
  actionOptions: PropTypes.shape({
    dropdowns: PropTypes.arrayOf(
      PropTypes.shape({
        display: PropTypes.string.isRequired,
        color: PropTypes.string,
        onClick: PropTypes.func,
        isDisabled: PropTypes.bool,
      }),
    ),
    buttons: PropTypes.arrayOf(
      PropTypes.shape({
        isDisabled: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
        isHidden: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
        isDisplayed: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
        text: PropTypes.string,
        icon: PropTypes.elementType,
        onClick: PropTypes.func.isRequired,
        tooltips: PropTypes.string,
        color: PropTypes.string,
      }),
    ),
    toolbars: PropTypes.arrayOf(
      PropTypes.shape({
        display: PropTypes.string.isRequired,
        onClick: PropTypes.func,
        icon: PropTypes.element,
        color: PropTypes.string,
        isDisabled: PropTypes.bool,
      }),
    ),
  }),
  disableToolbar: PropTypes.bool,
};
